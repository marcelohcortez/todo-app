import pkg from "../package.json";

// The version of this build, from package.json (the only place it is set). Shown in Settings, About.
export const APP_VERSION: string = pkg.version;
