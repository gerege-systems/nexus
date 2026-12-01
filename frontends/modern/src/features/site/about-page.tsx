import IdentityPage from "./identity/identity-page";
import SecurityPage from "./security/security-page";
import SiteFooter from "./site-footer";
import SiteHeader from "./site-header";
import SubsystemsPage from "./subsystems/subsystems-page";
import "./site.css";

// «Бидний тухай»: what used to be three pages (subsystems, identity, security)
// under one header, each at its own anchor so the old addresses still land.
export default function AboutPage() {
  return (
    <div className="site [min-height:100vh] [background:#f5f7fc] [color:#0f1a4a] [font-family:var(--font-landing)] [font-size:15px] [overflow-x:hidden]">
      <SiteHeader active="/about" />
      <SubsystemsPage />
      <IdentityPage />
      <SecurityPage />
      <SiteFooter />
    </div>
  );
}
