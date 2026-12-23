import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Engine, hasServer } from "@/lib/convert/server";
import { cn } from "@/lib/utils";

interface Props {
  engine: Engine;
  onEngine: (e: Engine) => void;
  consent: boolean;
  onConsent: (c: boolean) => void;
  /** What converting on this device gives, in one sentence. */
  deviceText: string;
  /** What the conversion server gives, in one sentence. */
  serverText: string;
}

/** Lets the visitor choose where a document is converted. Shown only when the site has a conversion server. */
const EngineChoice = ({ engine, onEngine, consent, onConsent, deviceText, serverText }: Props) => {
  if (!hasServer()) return null;
  const options: { value: Engine; name: string; text: string }[] = [
    { value: "device", name: "On this device", text: `${deviceText} Your file is not uploaded.` },
    { value: "server", name: "Conversion server, best quality", text: serverText },
  ];
  return (
    <fieldset>
      <legend className="text-sm font-medium text-foreground">Where to convert</legend>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              "cursor-pointer rounded-xl border-2 p-3 transition-smooth focus-within:ring-2 focus-within:ring-ring",
              engine === o.value ? "border-primary bg-accent/50" : "border-border hover:border-primary/40",
            )}
          >
            <input type="radio" name="engine" value={o.value} checked={engine === o.value} onChange={() => onEngine(o.value)} className="sr-only" />
            <span className="block text-sm font-semibold text-foreground">{o.name}</span>
            <span className="mt-1 block text-xs leading-snug text-muted-foreground">{o.text}</span>
          </label>
        ))}
      </div>
      {engine === "server" && (
        <div className="mt-3 flex items-start gap-3 rounded-xl border border-border bg-secondary p-3">
          <Checkbox id="upload-consent" checked={consent} onCheckedChange={(v) => onConsent(v === true)} className="mt-0.5" />
          <Label htmlFor="upload-consent" className="text-xs font-normal leading-relaxed text-muted-foreground">
            I agree that this document is uploaded to the conversion server for this conversion. It is deleted from the server as soon as the converted file has been sent back.
          </Label>
        </div>
      )}
    </fieldset>
  );
};

export default EngineChoice;
