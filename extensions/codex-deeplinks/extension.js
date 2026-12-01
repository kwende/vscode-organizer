const vscode = require("vscode");
const { findCodexThreadLinks } = require("./linkMatcher");

const openCodexThreadCommand = "codexDeeplinks.openThread";

const activate = (context) => {
  context.subscriptions.push(
    vscode.commands.registerCommand(openCodexThreadCommand, async (deepLink) => {
      const opened = await vscode.env.openExternal(
        vscode.Uri.parse(deepLink, true)
      );

      if (!opened) {
        vscode.window.showErrorMessage(
          `Windows was unable to open the Codex link: ${deepLink}`
        );
      }
    })
  );

  const linkProvider = {
    provideDocumentLinks(document) {
      return findCodexThreadLinks(document.getText()).map(
        ({ startOffset, endOffset, uri }) => {
          const start = document.positionAt(startOffset);
          const end = document.positionAt(endOffset);
          const link = new vscode.DocumentLink(
            new vscode.Range(start, end),
            vscode.Uri.parse(
              `command:${openCodexThreadCommand}?${encodeURIComponent(
                JSON.stringify([uri])
              )}`
            )
          );

          link.tooltip = "Open Codex conversation";
          return link;
        }
      );
    },
  };

  const documentSelector = [
    { scheme: "file" },
    { scheme: "untitled" },
  ];

  context.subscriptions.push(
    vscode.languages.registerDocumentLinkProvider(documentSelector, linkProvider)
  );
};

const deactivate = () => {};

module.exports = {
  activate,
  deactivate,
};

