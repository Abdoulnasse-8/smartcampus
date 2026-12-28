// QRCode core by Kazuhiko Arase (MIT); see docs/QRCODE_LICENSE.txt.
// qrcode-terminal's small vendored encoder is used locally to avoid a runtime service.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const QRCode = require('./qrcode');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const ErrorLevel = require('./qrcode/QRErrorCorrectLevel');

export function makeQrMatrix(value: string): boolean[][] {
  const code = new QRCode(-1, ErrorLevel.M);
  code.addData(value);
  code.make();
  return code.modules.map((row: Array<boolean | null>) => row.map(Boolean));
}
