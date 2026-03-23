export const monitorTabSwitch = (callback) => {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      callback("TAB_SWITCH");
    }
  });
};
