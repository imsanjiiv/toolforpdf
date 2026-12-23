import { useState } from "react";
import ToolShell from "@/components/tool/ToolShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ACCEPT } from "@/lib/pdf/accept";
import { runPdfJob } from "@/lib/pdf/client";
import { bytesOf, jobOpts, pdfOut, stem } from "@/lib/pdf/tool-helpers";

const UnlockPdf = () => {
  const [password, setPassword] = useState("");
  return (
    <ToolShell
      accept={ACCEPT.pdf}
      allowLocked
      dropLabel="Select a password-protected PDF"
      dropHint="Enter the document's password to save a copy without it."
      actionLabel="Unlock PDF"
      canRun={password.length > 0}
      notice="You need the document's own password. This tool does not guess, bypass or crack passwords — it only removes protection from files you are authorised to open."
      run={async ([input], ctx) => {
        const res = await runPdfJob("unlock", { file: await bytesOf(input.file), password }, jobOpts(ctx));
        setPassword("");
        return { files: [pdfOut(res.files[0], `${stem(input.file).replace(/-protected$/i, "")}-unlocked.pdf`)], title: "Password removed", detail: "This copy opens without a password." };
      }}
    >
      {() => (
        <div>
          <Label htmlFor="unlock-password">Document password</Label>
          <Input id="unlock-password" type="password" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1.5" />
        </div>
      )}
    </ToolShell>
  );
};

export default UnlockPdf;
