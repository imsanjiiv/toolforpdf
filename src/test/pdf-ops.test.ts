// @vitest-environment node
import { describe, expect, it } from "vitest";
import { ops } from "@/lib/pdf/ops";
import { describePdf, pdfText, samplePdf, SIZES, testContext } from "./helpers";

const sizes = (rot: number[] = [0, 0, 0, 90, 0]) => SIZES.map(([w, h], i) => ({ w, h, rot: rot[i] }));

describe("page operations keep size, orientation and order", () => {
  it("merge appends files in the given order", async () => {
    const a = await samplePdf("First");
    const b = await samplePdf("Second");
    const { files } = await ops.merge({ files: [a, b] }, testContext());
    expect(await describePdf(files[0])).toEqual([...sizes(), ...sizes()]);
    const text = await pdfText(files[0]);
    expect(text[0]).toBe("First page 1");
    expect(text[5]).toBe("Second page 1");
    expect(text).toHaveLength(10);
  });

  it("split writes one file per range with the right pages", async () => {
    const { files } = await ops.pick({ file: await samplePdf(), groups: [[1, 2], [4], [5, 3]] }, testContext());
    expect(files).toHaveLength(3);
    expect(await pdfText(files[0])).toEqual(["Sample page 1", "Sample page 2"]);
    expect(await describePdf(files[1])).toEqual([{ w: 595, h: 842, rot: 90 }]);
    expect(await pdfText(files[2])).toEqual(["Sample page 5", "Sample page 3"]);
  });

  it("rejects page numbers outside the document", async () => {
    await expect(ops.pick({ file: await samplePdf(), groups: [[6]] }, testContext())).rejects.toMatchObject({ code: "invalid-input" });
  });

  it("rotate adds to the existing rotation and leaves sizes alone", async () => {
    const { files } = await ops.rotate({ file: await samplePdf(), turns: [90, 0, 180, 90, 270] }, testContext());
    expect(await describePdf(files[0])).toEqual(sizes([90, 0, 180, 180, 270]));
  });

  it("organize reorders, drops and turns pages", async () => {
    const { files } = await ops.organize(
      { file: await samplePdf(), pages: [{ page: 5, turn: 0 }, { page: 1, turn: 90 }, { page: 4, turn: 0 }] },
      testContext(),
    );
    expect(await pdfText(files[0])).toEqual(["Sample page 5", "Sample page 1", "Sample page 4"]);
    expect(await describePdf(files[0])).toEqual([
      { w: 612, h: 792, rot: 0 }, { w: 595, h: 842, rot: 90 }, { w: 595, h: 842, rot: 90 },
    ]);
  });
});

describe("password protection is real PDF encryption", () => {
  it("protect gives a PDF that will not open without the password", async () => {
    const { files, info } = await ops.protect({ file: await samplePdf(), password: "s3cret-pass" }, testContext());
    expect(info?.cipher).toBe("AES-256");
    expect(new TextDecoder("latin1").decode(files[0].subarray(0, 5))).toBe("%PDF-");
    await expect(pdfText(files[0])).rejects.toMatchObject({ name: "PasswordException" });
    await expect(pdfText(files[0], "wrong")).rejects.toMatchObject({ name: "PasswordException" });
    expect((await pdfText(files[0], "s3cret-pass"))[0]).toBe("Sample page 1");
  });

  it("the protected file does not contain the page text or the password in the clear", async () => {
    const { files } = await ops.protect({ file: await samplePdf("Topsecret"), password: "hunter2-hunter2" }, testContext());
    const raw = new TextDecoder("latin1").decode(files[0]);
    expect(raw).not.toContain("Topsecret");
    expect(raw).not.toContain("hunter2-hunter2");
  });

  it("refuses short passwords", async () => {
    await expect(ops.protect({ file: await samplePdf(), password: "abc" }, testContext())).rejects.toMatchObject({ code: "invalid-input" });
  });

  it("unlock needs the correct password", async () => {
    const locked = (await ops.protect({ file: await samplePdf(), password: "s3cret-pass" }, testContext())).files[0];
    await expect(ops.unlock({ file: locked.slice(), password: "nope" }, testContext())).rejects.toMatchObject({ code: "invalid-password" });
    const { files } = await ops.unlock({ file: locked.slice(), password: "s3cret-pass" }, testContext());
    expect(await pdfText(files[0])).toHaveLength(5);
    expect(await describePdf(files[0])).toEqual(sizes());
  });

  it("unlock says so when the PDF has no password", async () => {
    await expect(ops.unlock({ file: await samplePdf(), password: "x" }, testContext())).rejects.toMatchObject({ code: "not-encrypted" });
  });

  it("other tools refuse a protected PDF instead of writing a broken one", async () => {
    const locked = (await ops.protect({ file: await samplePdf(), password: "s3cret-pass" }, testContext())).files[0];
    await expect(ops.merge({ files: [locked.slice(), await samplePdf()] }, testContext())).rejects.toMatchObject({ code: "encrypted" });
    await expect(ops.rotate({ file: locked.slice(), turns: [90] }, testContext())).rejects.toMatchObject({ code: "encrypted" });
    await expect(ops.watermark({ file: locked.slice(), text: "X", size: 40, opacity: 0.3, angle: 45 }, testContext())).rejects.toMatchObject({ code: "encrypted" });
    await expect(ops.compress({ file: locked.slice(), mode: "lossless" }, testContext())).rejects.toMatchObject({ code: "encrypted" });
  });

  it("inspect reports a locked file without failing", async () => {
    const locked = (await ops.protect({ file: await samplePdf(), password: "s3cret-pass" }, testContext())).files[0];
    expect((await ops.inspect({ file: locked }, testContext())).info).toMatchObject({ encrypted: true, needsPassword: true });
    expect((await ops.inspect({ file: await samplePdf() }, testContext())).info).toMatchObject({ encrypted: false, pages: 5 });
  });
});

describe("compression", () => {
  it("lossless shrinks an uncompressed PDF and keeps its text", async () => {
    const file = await samplePdf("Sample", false);
    const before = file.length;
    const { files, info } = await ops.compress({ file, mode: "lossless" }, testContext());
    expect(info?.before).toBe(before);
    expect(info?.noGain).toBeUndefined();
    expect(files[0].length).toBeLessThan(before);
    expect(info?.after).toBe(files[0].length);
    expect(await pdfText(files[0])).toEqual([1, 2, 3, 4, 5].map((n) => `Sample page ${n}`));
  });

  it("never reports success when the result is not smaller", async () => {
    const once = (await ops.compress({ file: await samplePdf(), mode: "lossless" }, testContext())).files[0];
    const size = once.length;
    const again = await ops.compress({ file: once, mode: "lossless" }, testContext());
    expect(again.files).toHaveLength(0);
    expect(again.info).toMatchObject({ noGain: true, before: size, after: size });
  });
});

describe("repair", () => {
  it("rebuilds a PDF whose cross-reference table is broken", async () => {
    const good = await samplePdf();
    const text = new TextDecoder("latin1").decode(good).replace(/startxref\n\d+/, "startxref\n1");
    const broken = Uint8Array.from(text, (c) => c.charCodeAt(0));
    const { files, info } = await ops.repair({ file: broken }, testContext());
    expect(info?.pages).toBe(5);
    expect(await pdfText(files[0])).toHaveLength(5);
  });

  it("recovers a file cut off before its end", async () => {
    const good = await samplePdf();
    const { files, info } = await ops.repair({ file: good.slice(0, good.length - 300) }, testContext());
    expect(info?.pages).toBe(5);
    expect((await pdfText(files[0]))[0]).toBe("Sample page 1");
  });

  it("fails clearly on a file with nothing to recover", async () => {
    const junk = new TextEncoder().encode("%PDF-1.4\nthis is not really a pdf at all");
    await expect(ops.repair({ file: junk }, testContext())).rejects.toMatchObject({ code: "damaged" });
  });
});

describe("repair of a file cut off inside a page", () => {
  it("keeps every page when the file ends in the middle of the last page's content", async () => {
    const stream = (text: string) => { const body = `BT /F1 24 Tf 50 700 Td (${text}) Tj ET`; return `<< /Length ${body.length} >>\nstream\n${body}\nendstream`; };
    const objects = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 6 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 7 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
      stream("First page"),
      stream("Second page"),
    ];
    const whole = "%PDF-1.4\n" + objects.map((o, i) => `${i + 1} 0 obj\n${o}\nendobj\n`).join("");
    const cut = whole.slice(0, whole.lastIndexOf("endstream") - 12); // ends inside the last stream, no trailer at all
    const { files, info } = await ops.repair({ file: Uint8Array.from(cut, (c) => c.charCodeAt(0)) }, testContext());
    expect(info?.pages).toBe(2);
    expect((await pdfText(files[0]))[0]).toBe("First page");
  });
});
