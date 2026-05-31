/**
 * ESC/POS receipt builder + WebUSB driver for thermal printers.
 *
 * Tested against Epson TM-T82 / TM-T20 (USB vendor 0x04b8). Compatible
 * with any printer speaking the standard ESC/POS command set on a
 * single bulk-OUT endpoint, which covers ~90% of consumer thermal
 * printers (Bixolon, Star TSP, Xprinter clones).
 *
 * Browser support: Chrome, Edge, Opera (WebUSB). Safari and Firefox do
 * not implement WebUSB — the POS app falls back to a print-friendly
 * HTML view that any browser can send to a system printer.
 */

const ENC = new TextEncoder();

const ESC = 0x1b;
const GS  = 0x1d;
const LF  = 0x0a;

// Allowlist of known receipt printer USB vendor IDs.
const KNOWN_VENDORS = [
  0x04b8, // Epson
  0x0519, // Star Micronics
  0x0fe6, // Xprinter / generic
  0x0dd4, // Custom Engineering
  0x0aa7, // POS-X
  0x1504, // Bixolon
  0x154f, // SNBC
];

export interface PrintLine {
  text: string;
  align?: 'left' | 'center' | 'right';
  bold?: boolean;
  doubleHeight?: boolean;
  doubleWidth?: boolean;
}

/** Build the byte sequence to print a structured ESC/POS receipt. */
export function buildReceipt(
  parts: PrintLine[],
  opts: { columns?: number; cut?: boolean; cashDrawer?: boolean } = {},
): Uint8Array {
  const cols = opts.columns ?? 32;
  const buf: number[] = [];

  // Initialise printer + select character code page (CP437 default).
  buf.push(ESC, 0x40);
  buf.push(ESC, 0x74, 0x00);

  for (const part of parts) {
    const align = part.align === 'center' ? 1 : part.align === 'right' ? 2 : 0;
    buf.push(ESC, 0x61, align);
    buf.push(ESC, 0x45, part.bold ? 0x01 : 0x00);

    let mask = 0x00;
    if (part.doubleHeight) mask |= 0x10;
    if (part.doubleWidth)  mask |= 0x20;
    buf.push(GS, 0x21, mask);

    for (const line of wrapToColumns(part.text, cols)) {
      pushBytes(buf, ENC.encode(line));
      buf.push(LF);
    }

    buf.push(GS, 0x21, 0x00);
    buf.push(ESC, 0x45, 0x00);
  }

  buf.push(LF, LF, LF);
  if (opts.cut !== false) {
    buf.push(GS, 0x56, 0x42, 0x00); // partial cut
  }
  if (opts.cashDrawer) {
    buf.push(ESC, 0x70, 0x00, 0x32, 0xff); // pulse pin 2
  }

  return Uint8Array.from(buf);
}

function pushBytes(buf: number[], data: Uint8Array): void {
  for (let i = 0; i < data.length; i++) {
    const v = data[i];
    if (v !== undefined) buf.push(v);
  }
}

function wrapToColumns(text: string, cols: number): string[] {
  const out: string[] = [];
  for (const raw of text.split('\n')) {
    if (raw.length <= cols) { out.push(raw); continue; }
    let line = '';
    for (const word of raw.split(/\s+/)) {
      if ((line + ' ' + word).trim().length > cols) {
        out.push(line);
        line = word;
      } else {
        line = line ? `${line} ${word}` : word;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

// ---------------------------------------------------------------------------
//  WebUSB driver
// ---------------------------------------------------------------------------

export interface PrinterAdapter {
  print(bytes: Uint8Array): Promise<void>;
  close(): Promise<void>;
  vendorId: number;
  productId: number;
}

export function isWebUsbAvailable(): boolean {
  return typeof navigator !== 'undefined' && Boolean((navigator as Navigator & { usb?: unknown }).usb);
}

export async function requestPrinter(): Promise<PrinterAdapter> {
  if (!isWebUsbAvailable()) {
    throw new Error('WebUSB is not available in this browser. Use Chrome / Edge.');
  }
  const usb = (navigator as Navigator & { usb: USB }).usb;
  const device = await usb.requestDevice({
    filters: KNOWN_VENDORS.map((vendorId) => ({ vendorId })),
  });
  return openPrinter(device);
}

export async function reconnectKnownPrinter(): Promise<PrinterAdapter | null> {
  if (!isWebUsbAvailable()) return null;
  const usb = (navigator as Navigator & { usb: USB }).usb;
  const devices = await usb.getDevices();
  const match = devices.find((d) => KNOWN_VENDORS.includes(d.vendorId));
  if (!match) return null;
  return openPrinter(match);
}

async function openPrinter(device: USBDevice): Promise<PrinterAdapter> {
  await device.open();
  if (device.configuration === null) {
    await device.selectConfiguration(1);
  }

  const iface = device.configuration!.interfaces[0];
  if (!iface) throw new Error('Printer has no interfaces');
  const alt = iface.alternates[0];
  if (!alt) throw new Error('Printer interface has no alternate');

  const outEndpoint = alt.endpoints.find((e) => e.direction === 'out');
  if (!outEndpoint) throw new Error('Printer has no OUT endpoint');

  await device.claimInterface(iface.interfaceNumber);

  return {
    vendorId: device.vendorId,
    productId: device.productId,
    async print(bytes) {
      try {
        await device.transferOut(outEndpoint.endpointNumber, bytes);
      } catch {
        await new Promise((r) => setTimeout(r, 80));
        await device.transferOut(outEndpoint.endpointNumber, bytes);
      }
    },
    async close() {
      try { await device.releaseInterface(iface.interfaceNumber); } catch { /* released */ }
      await device.close();
    },
  };
}
