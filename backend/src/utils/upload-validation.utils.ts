import type { UploadedFile } from "../types/main.types.js";

const startsWithBytes = (buffer: Buffer, signature: number[], offset = 0) =>
	signature.every((byte, index) => buffer[offset + index] === byte);

const hasAscii = (buffer: Buffer, value: string, offset = 0) =>
	buffer.toString("ascii", offset, offset + value.length) === value;

const hasIsoBmffBrand = (buffer: Buffer, brands: string[]) =>
	buffer.length >= 12 &&
	hasAscii(buffer, "ftyp", 4) &&
	brands.some((brand) => hasAscii(buffer, brand, 8));

type FileSignatureInput = Pick<UploadedFile, "buffer" | "mimetype">;

export const isValidImage = (file: FileSignatureInput) => {
	const { buffer, mimetype } = file;
	switch (mimetype) {
		case "image/jpeg":
			return startsWithBytes(buffer, [0xff, 0xd8, 0xff]);
		case "image/png":
			return startsWithBytes(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
		case "image/gif":
			return hasAscii(buffer, "GIF87a") || hasAscii(buffer, "GIF89a");
		case "image/webp":
			return hasAscii(buffer, "RIFF") && hasAscii(buffer, "WEBP", 8);
		case "image/heic":
		case "image/heif":
			return hasIsoBmffBrand(buffer, ["heic", "heix", "hevc", "hevx", "mif1", "msf1"]);
		default:
			return false;
	}
};

export const isValidAudio = (file: FileSignatureInput) => {
	const { buffer, mimetype } = file;
	switch (mimetype) {
		case "audio/mpeg":
		case "audio/mp3":
			return hasAscii(buffer, "ID3") ||
				(buffer.length > 1 && buffer[0] === 0xff && (buffer[1]! & 0xe0) === 0xe0);
		case "audio/wav":
		case "audio/wave":
		case "audio/x-wav":
			return hasAscii(buffer, "RIFF") && hasAscii(buffer, "WAVE", 8);
		case "audio/ogg":
			return hasAscii(buffer, "OggS");
		case "audio/flac":
			return hasAscii(buffer, "fLaC");
		case "audio/webm":
			return startsWithBytes(buffer, [0x1a, 0x45, 0xdf, 0xa3]);
		case "audio/aac":
			return buffer.length > 1 &&
				buffer[0] === 0xff &&
				(buffer[1]! & 0xf6) === 0xf0;
		case "audio/mp4":
		case "audio/x-m4a":
			return hasIsoBmffBrand(buffer, ["M4A ", "mp41", "mp42", "isom"]);
		default:
			return false;
	}
};
