import http from "http";
import net from "net";

export interface DeviceConfig {
  ip: string;
  name: string;
}

export interface DeviceStatus {
  online: boolean;
  ip: string;
}

// Use native http.get to avoid Next.js fetch patching breaking local-IP requests
function httpGet(url: string, timeoutMs = 5000): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { timeout: timeoutMs }, (res) => {
      let body = "";
      res.on("data", (chunk) => {
        body += chunk;
      });
      res.on("end", () => resolve({ status: res.statusCode ?? 0, body }));
    });
    req.on("timeout", () => {
      req.destroy();
      reject(new Error("Request timed out"));
    });
    req.on("error", reject);
  });
}

// Raw TCP multipart upload — bypasses Node http module's duplicate Content-Length behaviour
function httpPostMultipart(ip: string, path: string, fileBuffer: Buffer, filename: string, timeoutMs = 20000): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const boundary = `----SmallTVBoundary${Date.now()}`;
    const part = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: image/jpeg\r\n\r\n`),
      fileBuffer,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]);

    const requestHead = Buffer.from(
      `POST ${path} HTTP/1.1\r\n` +
        `Host: ${ip}\r\n` +
        `Content-Type: multipart/form-data; boundary=${boundary}\r\n` +
        `Content-Length: ${part.length}\r\n` +
        `Connection: close\r\n` +
        `\r\n`,
    );

    const socket = new net.Socket();
    let response = "";
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error("Upload timed out"));
    }, timeoutMs);

    socket.connect(80, ip, () => {
      socket.write(Buffer.concat([requestHead, part]));
    });
    socket.on("data", (chunk) => {
      response += chunk.toString();
    });
    socket.on("end", () => {
      clearTimeout(timer);
      const statusMatch = response.match(/^HTTP\/1\.\d (\d+)/);
      const status = statusMatch ? parseInt(statusMatch[1]) : 0;
      const bodyStart = response.indexOf("\r\n\r\n");
      resolve({ status, body: bodyStart >= 0 ? response.slice(bodyStart + 4) : "" });
    });
    socket.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

export async function pingDevice(ip: string): Promise<boolean> {
  try {
    const { status } = await httpGet(`http://${ip}/space.json`, 3000);
    return status >= 200 && status < 300;
  } catch {
    return false;
  }
}

export async function pushImageToDevice(ip: string, imageBuffer: Buffer, filename = "widget.jpg", uploadOnly = false): Promise<boolean> {
  // In single-push mode: switch to Photo Album mode (theme 3) first
  if (!uploadOnly) {
    await httpGet(`http://${ip}/set?theme=3`, 5000);
  }

  const upload = await httpPostMultipart(ip, "/doUpload?dir=/image/", imageBuffer, filename);
  if (upload.status < 200 || upload.status >= 300) {
    throw new Error(`Upload failed: HTTP ${upload.status}`);
  }

  // uploadOnly: skip set?img= — caller will activate slideshow separately
  if (uploadOnly) return true;

  const set = await httpGet(`http://${ip}/set?img=/image/${filename}`, 8000);
  if (set.status < 200 || set.status >= 300) {
    throw new Error(`Set failed: HTTP ${set.status}`);
  }

  return true;
}

// Clear all files in /image/ before a fresh Push All
export async function clearImageDir(ip: string): Promise<boolean> {
  try {
    const { status } = await httpGet(`http://${ip}/set?clear=image`, 8000);
    return status >= 200 && status < 300;
  } catch {
    return false;
  }
}

// Activate Photo Album slideshow: switch to theme 3, then enable autoplay with interval.
// Firmware API from image.html: set?i_i=<seconds>&autoplay=1
export async function activateSlideshow(ip: string, intervalSeconds: number): Promise<boolean> {
  try {
    await httpGet(`http://${ip}/set?theme=3`, 5000);
    const { status } = await httpGet(`http://${ip}/set?i_i=${intervalSeconds}&autoplay=1`, 8000);
    return status >= 200 && status < 300;
  } catch {
    return false;
  }
}

export async function setBrightness(ip: string, value: number): Promise<boolean> {
  try {
    const { status } = await httpGet(`http://${ip}/set?brt=${Math.round(value)}`, 5000);
    return status >= 200 && status < 300;
  } catch {
    return false;
  }
}

export async function getDeviceInfo(ip: string): Promise<Record<string, unknown> | null> {
  try {
    const { status, body } = await httpGet(`http://${ip}/space.json`, 5000);
    if (status < 200 || status >= 300) return null;
    return JSON.parse(body);
  } catch {
    return null;
  }
}
