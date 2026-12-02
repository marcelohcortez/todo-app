import KeepTrackApp from "@/components/KeepTrackApp";

// The whole app is one screen with tabs. It checks the session in the browser, so it is the same page for the
// website and the phone app.
export default function Page() {
  return <KeepTrackApp />;
}
