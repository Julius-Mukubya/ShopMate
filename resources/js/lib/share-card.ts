import QRCode from 'qrcode';

/**
 * Pictures that suppliers and brokers share: a product card (photo, name, price
 * and a QR code to the product) and a shop QR code with the shop logo in the middle.
 * Everything is drawn in the browser, so nothing is stored on the server.
 */

const INK = '#102a56';
const BRAND = '#1d4ed8';

/** Loads a picture so it can be drawn on a canvas. Returns null when it cannot be read. */
export async function loadPicture(
    src: string | null | undefined,
): Promise<HTMLImageElement | null> {
    if (!src) return null;

    try {
        const response = await fetch(src, { credentials: 'omit' });
        if (!response.ok) return null;

        const url = URL.createObjectURL(await response.blob());
        const image = new Image();
        image.src = url;
        await image.decode();
        URL.revokeObjectURL(url);

        return image;
    } catch {
        return null;
    }
}

function canvasOf(width: number, height: number) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image export unavailable');

    return { canvas, ctx };
}

function roundedRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

/** Draws a picture so it fills the box, cropping the edges. */
function drawCover(
    ctx: CanvasRenderingContext2D,
    image: HTMLImageElement,
    x: number,
    y: number,
    w: number,
    h: number,
) {
    const scale = Math.max(w / image.width, h / image.height);
    const sw = w / scale;
    const sh = h / scale;
    ctx.drawImage(
        image,
        (image.width - sw) / 2,
        (image.height - sh) / 2,
        sw,
        sh,
        x,
        y,
        w,
        h,
    );
}

function wrap(
    ctx: CanvasRenderingContext2D,
    text: string,
    width: number,
    lines: number,
): string[] {
    const words = text.split(/\s+/).filter(Boolean);
    const out: string[] = [];
    let line = '';

    for (const word of words) {
        const next = line ? `${line} ${word}` : word;
        if (ctx.measureText(next).width <= width || !line) {
            line = next;
        } else {
            out.push(line);
            line = word;
        }
    }
    if (line) out.push(line);

    if (out.length > lines) {
        const kept = out.slice(0, lines);
        let last = kept[lines - 1];
        while (last.length > 1 && ctx.measureText(`${last}…`).width > width)
            last = last.slice(0, -1);
        kept[lines - 1] = `${last}…`;

        return kept;
    }

    return out;
}

/** A round shop logo, or the first letter of the shop name when it has none. */
function drawBadge(
    ctx: CanvasRenderingContext2D,
    logo: HTMLImageElement | null,
    name: string,
    cx: number,
    cy: number,
    radius: number,
) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    if (logo) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
        drawCover(ctx, logo, cx - radius, cy - radius, radius * 2, radius * 2);
    } else {
        ctx.fillStyle = BRAND;
        ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${Math.round(radius * 1.1)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText((name.trim()[0] ?? 'A').toUpperCase(), cx, cy + 2);
    }
    ctx.restore();
}

/** A QR code with the shop logo (or its first letter) in the middle. */
export async function qrCanvas(
    url: string,
    size: number,
    logo: HTMLImageElement | null,
    name: string,
): Promise<HTMLCanvasElement> {
    const { canvas, ctx } = canvasOf(size, size);
    // The highest error correction lets the centre be covered by the logo.
    await QRCode.toCanvas(canvas, url, {
        errorCorrectionLevel: 'H',
        margin: 2,
        width: size,
        color: { dark: INK, light: '#ffffff' },
    });

    const radius = size * 0.13;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, radius + size * 0.02, 0, Math.PI * 2);
    ctx.fill();
    drawBadge(ctx, logo, name, size / 2, size / 2, radius);

    return canvas;
}

export type ShopQrInput = {
    url: string;
    shopName: string;
    logo: string | null;
};

/** The shop's QR sheet: QR code, logo in the middle, shop name and address underneath. */
export async function shopQrImage({
    url,
    shopName,
    logo,
}: ShopQrInput): Promise<HTMLCanvasElement> {
    const logoImage = await loadPicture(logo);
    const { canvas, ctx } = canvasOf(900, 1100);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 900, 1100);
    ctx.fillStyle = '#eff6ff';
    roundedRect(ctx, 30, 30, 840, 1040, 40);
    ctx.fill();

    const qr = await qrCanvas(url, 720, logoImage, shopName);
    ctx.fillStyle = '#ffffff';
    roundedRect(ctx, 80, 80, 740, 740, 30);
    ctx.fill();
    ctx.drawImage(qr, 90, 90);

    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = 'bold 56px sans-serif';
    wrap(ctx, shopName, 760, 2).forEach((line, index) =>
        ctx.fillText(line, 450, 905 + index * 64),
    );
    ctx.font = '32px sans-serif';
    ctx.fillStyle = '#475569';
    ctx.fillText('Scan to visit this shop on Aire', 450, 1030);

    return canvas;
}

export type ProductCardInput = {
    name: string;
    priceText: string;
    image: string | null;
    url: string;
    shopName: string;
    shopLogo: string | null;
};

/** The advert: photo, name, price, who sells it and a QR code to the product page. */
export async function productCardImage(
    input: ProductCardInput,
): Promise<HTMLCanvasElement> {
    const [photo, logo] = await Promise.all([
        loadPicture(input.image),
        loadPicture(input.shopLogo),
    ]);
    const width = 1080;
    const height = 1350;
    const { canvas, ctx } = canvasOf(width, height);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    // Header: shop logo and name.
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, width, 130);
    drawBadge(ctx, logo, input.shopName, 85, 65, 44);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText(wrap(ctx, input.shopName, 740, 1)[0] ?? '', 150, 65, 740);
    ctx.textAlign = 'right';
    ctx.font = 'bold 38px sans-serif';
    ctx.fillText('Aire', width - 50, 65);

    // Photo.
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 130, width, 640);
    if (photo) drawCover(ctx, photo, 0, 130, width, 640);

    // Name and price.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = INK;
    ctx.font = 'bold 54px sans-serif';
    wrap(ctx, input.name, 620, 2).forEach((line, index) =>
        ctx.fillText(line, 50, 850 + index * 64),
    );
    ctx.fillStyle = BRAND;
    ctx.font = 'bold 72px sans-serif';
    ctx.fillText(input.priceText, 50, 1030, 620);

    // QR code to the product page.
    const qr = await qrCanvas(input.url, 340, logo, input.shopName);
    ctx.fillStyle = '#ffffff';
    roundedRect(ctx, 700, 800, 340, 340, 24);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    roundedRect(ctx, 700, 800, 340, 340, 24);
    ctx.stroke();
    ctx.drawImage(qr, 700, 800);
    ctx.fillStyle = '#475569';
    ctx.textAlign = 'center';
    ctx.font = '28px sans-serif';
    ctx.fillText('Scan to see and buy', 870, 1185);

    // Footer.
    ctx.fillStyle = '#eff6ff';
    ctx.fillRect(0, 1230, width, 120);
    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    ctx.font = '30px sans-serif';
    ctx.fillText(
        wrap(ctx, input.url.replace(/^https?:\/\//, ''), 980, 1)[0] ?? '',
        50,
        1300,
        980,
    );

    return canvas;
}

export function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise((resolve, reject) =>
        canvas.toBlob(
            (blob) =>
                blob ? resolve(blob) : reject(new Error('Image export failed')),
            'image/png',
        ),
    );
}

/** Saves an image to the device. */
export function saveBlob(blob: Blob, fileName: string) {
    const href = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = href;
    link.download = fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
}

/** Whether this browser can hand a picture to another app such as WhatsApp. */
export function canShareFile(blob: Blob, fileName: string): File | null {
    if (typeof navigator === 'undefined' || !navigator.canShare) return null;
    const file = new File([blob], fileName, { type: 'image/png' });

    return navigator.canShare({ files: [file] }) ? file : null;
}
