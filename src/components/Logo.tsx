import { Link } from "react-router-dom";
import appIcon from "@/assets/app-icon.png";

const Logo = ({ size = "default" }: { size?: "default" | "large" }) => (
  <Link to="/" className={`flex items-center gap-2.5 font-display ${size === "large" ? "text-xl" : "text-lg"} font-extrabold tracking-tight`}>
    <img src={appIcon} alt="TOOL FOR PDF logo" className={`${size === "large" ? "h-9 w-9" : "h-8 w-8"} object-contain`} />
    <span className="flex items-baseline gap-1">
      <span className="text-foreground">TOOL</span>
      <span className="text-sm font-semibold text-muted-foreground">FOR</span>
      <span className="text-primary-deep">PDF</span>
    </span>
  </Link>
);

export default Logo;
