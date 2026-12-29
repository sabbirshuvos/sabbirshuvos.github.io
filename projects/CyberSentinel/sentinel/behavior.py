"""Local multivariate outlier detection on numeric counters only."""
import math
from statistics import median, quantiles

FEATURES = ("Inbound rate", "Outbound rate", "TCP sessions", "File changes", "Failed sign-ins", "CPU")
WARMUP = 60
# Minimum absolute shifts prevent near-zero baselines amplifying tiny changes.
FLOORS = (262144, 262144, 15, 10, 5, 40)


class Behavior:
    def __init__(self):
        self.state = dict(status="Learning", size=0, score=None, signals=[], warmup=WARMUP)
        self.model = None
        self.age = 0
        self.last_alert = 0

    def score(self, history, sample, ts):
        count = len(history)
        self.state["size"] = count
        if count < WARMUP:
            self.state.update(status="Learning", score=None, signals=[])
            self.model = None
            return False
        if self.model is None or self.age >= 30:
            from sklearn.ensemble import IsolationForest
            self.model = IsolationForest(n_estimators=64, max_samples=min(count, 256), random_state=11,
                                         n_jobs=1, contamination="auto")
            self.model.fit([[math.log1p(x) for x in row] for row in history])
            self.centers = [median(col) for col in zip(*history)]
            self.limits = []
            for col, center, floor in zip(zip(*history), self.centers, FLOORS):
                q1, _, q3 = quantiles(col, n=4, method="inclusive")
                self.limits.append(center + max(floor, 8 * (q3 - q1)))
            self.age = 0
        self.age += 1
        score = -float(self.model.score_samples([[math.log1p(x) for x in sample]])[0])
        signals = sorted([
            dict(name=key, value=round(value, 1), baseline=round(base, 1),
                 change=round(abs(math.log1p(value) - math.log1p(base)), 3))
            for key, value, base in zip(FEATURES, sample, self.centers)
        ], key=lambda r: r["change"], reverse=True)
        self.state.update(status="Active", score=round(score, 3), signals=signals)
        # Tree scores saturate outside training ranges. Keep a separate, explicit
        # multi-signal rule instead of interpreting the score as a probability.
        extreme = sum(v > limit for v, limit in zip(sample, self.limits))
        reason = ("Isolation Forest" if score >= .65 else
                  "Multiple extreme measurements" if extreme >= 3 else "")
        self.state.update(reason=reason)
        if reason and ts - self.last_alert >= 300:
            self.last_alert = ts
            return True
        return False
