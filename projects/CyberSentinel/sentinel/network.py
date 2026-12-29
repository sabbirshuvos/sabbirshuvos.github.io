"""Local counters and a transient list of established TCP sockets. No packet capture."""
import time

import psutil


class Network:
    def __init__(self):
        self.previous = None
        self.rows = []
        self.state = "Waiting"
        self.rate = (0, 0)
        self.total = 0
        self.last_high = 0

    def measure(self):
        io = psutil.net_io_counters()
        if not io:
            self.state = "No network counters"
            return False
        current = (io.bytes_recv, io.bytes_sent, time.monotonic())
        if self.previous:
            seconds = max(.1, current[2] - self.previous[2])
            self.rate = tuple(round(max(0, current[i]-self.previous[i]) / seconds, 1)
                              for i in range(2))
        self.previous = current
        try:
            rows = []
            names = {}
            for conn in psutil.net_connections(kind="tcp"):
                if conn.status != psutil.CONN_ESTABLISHED or not conn.raddr:
                    continue
                if conn.pid not in names:
                    try:
                        names[conn.pid] = psutil.Process(conn.pid).name() if conn.pid else "System"
                    except (psutil.Error, OSError):
                        names[conn.pid] = "Unavailable"
                rows.append({"process": names[conn.pid], "peer": conn.raddr.ip,
                             "port": conn.raddr.port, "pid": conn.pid})
            self.rows = sorted(rows, key=lambda r: r["process"].lower())[:100]
            self.total = len(rows)
            self.state = "Monitoring"
        except (psutil.Error, OSError):
            self.state, self.total, self.rows = "Counters only", 0, []
        return True
