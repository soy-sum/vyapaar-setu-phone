// The seller app's fonts: Hind for Latin and Devanagari, Hind Siliguri for Bengali. Punjabi and
// Kannada keep Noto Sans (loaded by the root layout). Bundled from npm; nothing loads at run time.
import "@fontsource/hind/400.css";
import "@fontsource/hind/500.css";
import "@fontsource/hind/600.css";
import "@fontsource/hind/700.css";
import "@fontsource/hind-siliguri/400.css";
import "@fontsource/hind-siliguri/500.css";
import "@fontsource/hind-siliguri/600.css";
import "@fontsource/hind-siliguri/700.css";

export default function SetuLayout({ children }: { children: React.ReactNode }) {
  return <div className="setu-app min-h-screen bg-bg">{children}</div>;
}
