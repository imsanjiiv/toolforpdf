import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import ToolShell from "@/components/tool/ToolShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ACCEPT } from "@/lib/pdf/accept";
import { runPdfJob } from "@/lib/pdf/client";
import { bytesOf, jobOpts, pdfOut, stem } from "@/lib/pdf/tool-helpers";

const MIN = 6;

const ProtectPdf = () => {
  // The password lives only in this component's memory. It is never logged, stored or sent anywhere.
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const mismatch = confirm.length > 0 && confirm !== password;
  const short = password.length > 0 && password.length < MIN;

  return (
    <ToolShell
      accept={ACCEPT.pdf}
      dropLabel="Select a PDF to protect"
      dropHint="The result is a standard password-protected PDF that opens in any PDF reader."
      actionLabel="Protect PDF"
      canRun={password.length >= MIN && password === confirm}
      notice="The PDF is encrypted with AES-256, the strongest encryption the PDF standard defines. There is no way to recover a forgotten password — keep it somewhere safe. A short or guessable password can still be guessed, so choose a long one."
      run={async ([input], ctx) => {
        const res = await runPdfJob("protect", { file: await bytesOf(input.file), password }, jobOpts(ctx));
        setPassword("");
        setConfirm("");
        return {
          files: [pdfOut(res.files[0], `${stem(input.file)}-protected.pdf`)],
          title: "PDF protected",
          detail: "The file was checked after encryption: it cannot be opened without the password.",
        };
      }}
    >
      {() => (
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="protect-password">Password</Label>
            <div className="relative mt-1.5">
              <Input id="protect-password" type={show ? "text" : "password"} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="pr-11" aria-invalid={short} />
              <Button type="button" variant="ghost" size="icon" className="absolute right-1 top-1/2 h-8 w-8 -translate-y-1/2" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"}>
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
            </div>
            <p className={short ? "mt-1 text-xs text-destructive" : "mt-1 text-xs text-muted-foreground"}>At least {MIN} characters.</p>
          </div>
          <div>
            <Label htmlFor="protect-confirm">Repeat password</Label>
            <Input id="protect-confirm" type={show ? "text" : "password"} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="mt-1.5" aria-invalid={mismatch} />
            {mismatch && <p className="mt-1 text-xs text-destructive">The passwords do not match.</p>}
          </div>
        </div>
      )}
    </ToolShell>
  );
};

export default ProtectPdf;
