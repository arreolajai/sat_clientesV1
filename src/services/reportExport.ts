import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';

function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(',');
  const mimeMatch = parts[0].match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const bstr = atob(parts[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  return new Blob([u8arr], { type: mime });
}

function getImageDimensions(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.width, height: img.height });
    img.onerror = (err) => reject(err);
    img.src = dataUrl;
  });
}

export async function captureElementToPng(element: HTMLElement): Promise<string> {
  // Wait a frame so non-animated Recharts SVGs are fully painted
  await new Promise((r) => requestAnimationFrame(() => r(undefined)));
  return toPng(element, {
    cacheBust: true,
    pixelRatio: 2,
    backgroundColor: '#ffffff',
    filter: (node) => {
      if (node instanceof HTMLElement && node.dataset.noExport === 'true') {
        return false;
      }
      return true;
    },
  });
}

export async function exportReportAsPng(
  element: HTMLElement,
  filename: string,
  shareTitle?: string,
): Promise<{ shared: boolean }> {
  const dataUrl = await captureElementToPng(element);
  const blob = dataUrlToBlob(dataUrl);
  const file = new File([blob], filename, { type: 'image/png' });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: shareTitle || 'Reporte de Cumplimiento Fiscal SAT',
        text: 'Resumen visual de cumplimiento de obligaciones fiscales SAT.',
        files: [file],
      });
      return { shared: true };
    } catch (err) {
      // If user cancels share sheet, don't force download unless AbortError wasn't intentional
      if (err instanceof Error && err.name === 'AbortError') {
        return { shared: false };
      }
    }
  }

  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return { shared: false };
}

export async function exportReportAsPdf(
  container: HTMLElement,
  filename: string,
  firmName: string,
): Promise<void> {
  const pageNodes = Array.from(container.querySelectorAll<HTMLElement>('[data-report-page]'));
  const targets = pageNodes.length > 0 ? pageNodes : [container];

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter',
  });

  const pageWidth = pdf.internal.pageSize.getWidth(); // 215.9 mm
  const pageHeight = pdf.internal.pageSize.getHeight(); // 279.4 mm
  const marginX = 8;
  const marginTop = 8;
  const footerHeight = 8;
  const usableWidth = pageWidth - marginX * 2;
  const usableHeight = pageHeight - marginTop - footerHeight;

  for (let i = 0; i < targets.length; i++) {
    if (i > 0) {
      pdf.addPage('letter', 'portrait');
    }

    const node = targets[i];
    const dataUrl = await captureElementToPng(node);
    const dims = await getImageDimensions(dataUrl);
    const ratio = dims.height / dims.width;

    let renderWidth = usableWidth;
    let renderHeight = renderWidth * ratio;

    if (renderHeight > usableHeight) {
      renderHeight = usableHeight;
      renderWidth = renderHeight / ratio;
    }

    const offsetX = marginX + (usableWidth - renderWidth) / 2;
    pdf.addImage(dataUrl, 'PNG', offsetX, marginTop, renderWidth, renderHeight, undefined, 'FAST');

    pdf.setFontSize(8);
    pdf.setTextColor(100, 116, 139);
    pdf.text(
      `${firmName} — Control de Cumplimiento Fiscal SAT`,
      marginX,
      pageHeight - 4,
    );
    pdf.text(
      `Página ${i + 1} de ${targets.length}`,
      pageWidth - marginX,
      pageHeight - 4,
      { align: 'right' },
    );
  }

  pdf.save(filename);
}
