
export const PWA_LAUNCH_PARAM = "source";
export const PWA_LAUNCH_VALUE = "pwa";

export const PWA_START_URL = `/?${PWA_LAUNCH_PARAM}=${PWA_LAUNCH_VALUE}`;


export const PWA_LAUNCH_HEADER = "x-pwa-launch";

/** Whether this request is the navigation an installed app makes on launch. */
export function isPwaLaunch(url: URL): boolean {
  return url.searchParams.get(PWA_LAUNCH_PARAM) === PWA_LAUNCH_VALUE;
}
