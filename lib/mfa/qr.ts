import QRCode from "qrcode";

/** Data-URL PNG for authenticator enrollment QR. */
export async function otpAuthQrDataUrl(otpauthUri: string): Promise<string> {
  return QRCode.toDataURL(otpauthUri, {
    errorCorrectionLevel: "M",
    margin: 2,
    width: 240,
    color: {
      dark: "#2b3340",
      light: "#ffffff",
    },
  });
}
