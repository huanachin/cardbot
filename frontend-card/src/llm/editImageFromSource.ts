export async function editImageFromSource(input: {
  sourceImageUrlOrDataUrl: string;
  referenceImageUrlOrDataUrl?: string | null;
  instruction: string;
}): Promise<string> {
  const sourceImageUrlOrDataUrl = await resolveSourceImageToDataUrl(
    input.sourceImageUrlOrDataUrl,
  );
  const referenceImageUrlOrDataUrl = input.referenceImageUrlOrDataUrl
    ? await resolveSourceImageToDataUrl(input.referenceImageUrlOrDataUrl)
    : null;

  const response = await fetch("/api/ai/image/edit", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      instruction: input.instruction,
      sourceImageUrlOrDataUrl,
      ...(referenceImageUrlOrDataUrl
        ? { referenceImageUrlOrDataUrl }
        : {}),
    }),
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const errorMessage =
      payload?.detail || payload?.message || "No se pudo personalizar la imagen en servidor.";
    throw new Error(errorMessage);
  }

  const dataUrl = payload?.dataUrl;
  if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:")) {
    throw new Error("Respuesta de Gemini invalida.");
  }

  return dataUrl;
}

async function resolveSourceImageToDataUrl(sourceImageUrlOrDataUrl: string): Promise<string> {
  if (sourceImageUrlOrDataUrl.startsWith("data:")) {
    return sourceImageUrlOrDataUrl;
  }

  const absoluteUrl = new URL(sourceImageUrlOrDataUrl, window.location.origin).toString();
  const response = await fetch(absoluteUrl, {
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error(
      `No se pudo cargar la imagen origen para personalizarla. HTTP ${response.status}.`,
    );
  }

  const imageBlob = await response.blob();
  if (imageBlob.size === 0) {
    throw new Error("La imagen origen esta vacia.");
  }

  return await blobToDataUrl(imageBlob);
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string" || !result.startsWith("data:")) {
        reject(new Error("No se pudo convertir la imagen a base64."));
        return;
      }

      resolve(result);
    };
    reader.onerror = () => reject(new Error("No se pudo leer la imagen origen."));
    reader.readAsDataURL(blob);
  });
}
