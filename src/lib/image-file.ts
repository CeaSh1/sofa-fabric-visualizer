import { isNativeShell } from "@/lib/api-url";

function saveWithLink(dataUrl: string, filename: string) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function downloadDataUrl(dataUrl: string, baseName: string) {
  const ext = dataUrl.startsWith("data:image/png") ? "png" : "jpg";
  const filename = `${baseName}.${ext}`;
  if (!isNativeShell()) {
    saveWithLink(dataUrl, filename);
    return;
  }
  void (async () => {
    try {
      const blob = await (await fetch(dataUrl)).blob();
      const type = blob.type || (ext === "png" ? "image/png" : "image/jpeg");
      const file = new File([blob], filename, { type });
      if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
        await navigator.share({ files: [file], title: baseName });
        return;
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
    saveWithLink(dataUrl, filename);
  })();
}

export function readImageFile(file: File, maxEdge = 480) {
  return fileToDataUrl(file).then((url) => shrinkDataUrl(url, maxEdge, 0.72));
}

export function shrinkDataUrl(dataUrl: string, maxEdge = 960, quality = 0.7) {
  return new Promise<string>((resolve, reject) => {
    if (!dataUrl.startsWith("data:image")) {
      reject(new Error("Görsel okunamadı."));
      return;
    }
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, maxEdge / Math.max(image.width, image.height, 1));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error("Görsel hazırlanamadı."));
        return;
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    image.onerror = () => reject(new Error("Görsel açılamadı."));
    image.src = dataUrl;
  });
}

export function averageHex(dataUrl: string) {
  return new Promise<string>((resolve) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 8;
      canvas.height = 8;
      const context = canvas.getContext("2d");
      if (!context) {
        resolve("#c4a574");
        return;
      }
      context.drawImage(image, 0, 0, 8, 8);
      const data = context.getImageData(0, 0, 8, 8).data;
      let red = 0;
      let green = 0;
      let blue = 0;
      let count = 0;
      for (let index = 0; index < data.length; index += 4) {
        if (data[index + 3] < 20) continue;
        red += data[index];
        green += data[index + 1];
        blue += data[index + 2];
        count += 1;
      }
      if (!count) {
        resolve("#c4a574");
        return;
      }
      const channel = (value: number) =>
        Math.round(value / count)
          .toString(16)
          .padStart(2, "0");
      resolve(`#${channel(red)}${channel(green)}${channel(blue)}`);
    };
    image.onerror = () => resolve("#c4a574");
    image.src = dataUrl;
  });
}

function fileToDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Dosya okunamadı."));
    reader.readAsDataURL(file);
  });
}
