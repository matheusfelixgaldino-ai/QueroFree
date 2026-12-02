/** Redimensiona uma imagem para caber no localStorage (JPEG, lado máx. 320px). */
export function resizeImage(file: File, max = 320): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Arquivo de imagem inválido.'));
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Navegador sem suporte a imagens.'));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'));
    reader.onload = () => resolve(reader.result as string);
    reader.readAsDataURL(file);
  });
}

export interface ProofImage { dataUrl: string; width: number; height: number; size: number }
/**
 * Valida e comprime uma foto de comprovação (documento ou selfie): precisa ser JPG/PNG legível,
 * ter resolução mínima, não estar em branco e é reduzida para caber no armazenamento local.
 */
export function prepareProofImage(file: File, minSide = 480, max = 1400): Promise<ProofImage> {
  return new Promise((resolve, reject) => {
    if (!['image/jpeg', 'image/png'].includes(file.type)) return reject(new Error('Envie uma imagem JPG ou PNG.'));
    if (file.size > 12 * 1024 * 1024) return reject(new Error('A imagem excede 12 MB.'));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Arquivo de imagem inválido ou corrompido.'));
      img.onload = () => {
        if (Math.min(img.width, img.height) < minSide) return reject(new Error(`Imagem muito pequena (mínimo de ${minSide} px no menor lado). Tire a foto com mais resolução.`));
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Navegador sem suporte a imagens.'));
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        // imagem em branco / uniforme: desvio padrão de luminância em amostra 32×32
        const sm = document.createElement('canvas'); sm.width = 32; sm.height = 32;
        const sc = sm.getContext('2d');
        if (sc) {
          sc.drawImage(canvas, 0, 0, 32, 32);
          const px = sc.getImageData(0, 0, 32, 32).data;
          const lum: number[] = [];
          for (let i = 0; i < px.length; i += 4) lum.push(0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]);
          const mean = lum.reduce((a, b) => a + b, 0) / lum.length;
          const sd = Math.sqrt(lum.reduce((a, b) => a + (b - mean) ** 2, 0) / lum.length);
          if (sd < 6) return reject(new Error('A imagem parece em branco ou sem conteúdo. Envie uma foto nítida e bem iluminada.'));
        }
        let q = 0.8;
        let dataUrl = canvas.toDataURL('image/jpeg', q);
        while (dataUrl.length > 1_200_000 && q > 0.4) { q -= 0.1; dataUrl = canvas.toDataURL('image/jpeg', q); }
        resolve({ dataUrl, width: canvas.width, height: canvas.height, size: Math.round(dataUrl.length * 0.75) });
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
