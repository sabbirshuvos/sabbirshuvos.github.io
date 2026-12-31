package bd.autocare;

import java.io.*;
import java.util.Base64;
import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;

final class Images {
  // Decode bounded JPEGs and re-encode without client metadata.
  static byte[] jpeg(String s) {
    try (var in =
        new MemoryCacheImageInputStream(new ByteArrayInputStream(Base64.getDecoder().decode(s)))) {
      var reader = ImageIO.getImageReadersByFormatName("JPEG").next();
      try {
        reader.setInput(in);
        if (reader.getWidth(0) > 1600 || reader.getHeight(0) > 1600) throw new IOException();
        var out = new ByteArrayOutputStream();
        ImageIO.write(reader.read(0), "jpg", out);
        return out.toByteArray();
      } finally {
        reader.dispose();
      }
    } catch (Exception e) {
      throw new org.springframework.web.server.ResponseStatusException(
          org.springframework.http.HttpStatus.BAD_REQUEST, "Upload a smaller, valid JPEG.");
    }
  }
}
