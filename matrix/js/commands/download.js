/**
 * @file matrix/js/commands/download.js
 * `download cv` opens the CV, as a direct download if it is on Google Drive.
 */

import { own } from "../utils.js";

export default function downloadCvCommand(args, context) {
  const { appendToTerminal, userConfig, config } = context;
  const downloadConfig = config.download;
  const messages = downloadConfig.messages;
  const fileKey = args[0] ? args[0].toLowerCase() : null;
  // `messages` is in the same table as the files.
  const fileConfig =
    fileKey === "messages" ? undefined : own(downloadConfig, fileKey);

  if (fileConfig) {
    const fileUrl = userConfig[fileConfig.userConfigKey];
    if (!fileUrl || fileUrl === "" || fileUrl === fileConfig.placeholder) {
      return appendToTerminal(
        `<div class='output-error'>${messages.not_configured}</div>`,
      );
    }

    appendToTerminal(`<div>${messages.preparing}</div>`);
    let finalLink = fileUrl;
    const gDriveRegex = new RegExp(fileConfig.gDriveRegex);
    const match = fileUrl.match(gDriveRegex);

    if (match && match[1]) {
      finalLink = `https://drive.google.com/uc?export=download&id=${match[1]}`;
      appendToTerminal(`<div>${messages.gdrive_format}</div>`);
    } else {
      appendToTerminal(`<div>${messages.direct_link}</div>`);
    }

    const linkEl = document.createElement("a");
    linkEl.href = finalLink;
    const userNameForFile = (userConfig.name || "User").replace(/\s+/g, "_");
    linkEl.download = fileConfig.filenameTemplate.replace(
      "{{userName}}",
      userNameForFile,
    );
    linkEl.target = "_blank";
    linkEl.rel = "noopener noreferrer";

    document.body.appendChild(linkEl);
    linkEl.click();
    document.body.removeChild(linkEl);

    appendToTerminal(`<div>${messages.popup_blocked}</div>`);
  } else {
    appendToTerminal(`<div class='output-error'>${messages.usage}</div>`);
  }
}
