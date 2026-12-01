const vscode = require("vscode");
const {
  findCurrentFocusRanges,
  findDoneOwnerEdits,
  findNewDoneLineNumbers,
  findUnresolvedAwaitLines,
} = require("./statusParser");

const configurationSection = "progressAwaitHighlighter";
const focusPulseIntervalMilliseconds = 200;
const focusPulseStepCount = 24;
const focusMinimumOpacity = 0.1;
const focusMaximumOpacity = 0.26;

const createAwaitDecoration = () =>
  vscode.window.createTextEditorDecorationType({
    backgroundColor: "rgba(255, 193, 7, 0.22)",
    borderRadius: "4px",
  });

const createFocusDecoration = (opacity) =>
  vscode.window.createTextEditorDecorationType({
    backgroundColor: `rgba(54, 148, 255, ${opacity})`,
    borderRadius: "4px",
  });

const createFocusPulseDecorations = () =>
  Array.from({ length: focusPulseStepCount }, (_, index) => {
    const phase = (2 * Math.PI * index) / focusPulseStepCount;
    const normalizedOpacity = (1 - Math.cos(phase)) / 2;
    const opacity =
      focusMinimumOpacity +
      normalizedOpacity * (focusMaximumOpacity - focusMinimumOpacity);

    return createFocusDecoration(opacity.toFixed(3));
  });

const activate = (context) => {
  const awaitDecoration = createAwaitDecoration();
  const focusPulseDecorations = createFocusPulseDecorations();
  const focusStaticDecoration = createFocusDecoration(0.18);
  const focusRangesByEditor = new Map();
  const focusDecorationIndexByEditor = new Map();
  const documentTextByUri = new Map();
  let focusPulseIndex = 0;

  const documentKey = (document) => document.uri.toString();
  const rememberDocument = (document) => {
    documentTextByUri.set(documentKey(document), document.getText());
  };

  vscode.workspace.textDocuments.forEach(rememberDocument);

  const getConfiguration = () =>
    vscode.workspace.getConfiguration(configurationSection);
  let extensionEnabled = getConfiguration().get("enabled", true);
  let focusPulseEnabled = getConfiguration().get(
    "currentFocusPulse",
    true
  );

  const refreshConfiguration = () => {
    const configuration = getConfiguration();
    extensionEnabled = configuration.get("enabled", true);
    focusPulseEnabled = configuration.get("currentFocusPulse", true);
  };

  const clearFocusDecoration = (editor) => {
    const previousIndex = focusDecorationIndexByEditor.get(editor);

    if (previousIndex !== undefined) {
      editor.setDecorations(focusPulseDecorations[previousIndex], []);
      focusDecorationIndexByEditor.delete(editor);
    }

    editor.setDecorations(focusStaticDecoration, []);
  };

  const renderFocusDecoration = (editor, pulseEnabled) => {
    const ranges = focusRangesByEditor.get(editor) ?? [];

    if (!pulseEnabled) {
      const previousIndex = focusDecorationIndexByEditor.get(editor);

      if (previousIndex !== undefined) {
        editor.setDecorations(focusPulseDecorations[previousIndex], []);
        focusDecorationIndexByEditor.delete(editor);
      }

      editor.setDecorations(focusStaticDecoration, ranges);
      return;
    }

    editor.setDecorations(focusStaticDecoration, []);
    const previousIndex = focusDecorationIndexByEditor.get(editor);

    if (previousIndex !== undefined && previousIndex !== focusPulseIndex) {
      editor.setDecorations(focusPulseDecorations[previousIndex], []);
    }

    editor.setDecorations(focusPulseDecorations[focusPulseIndex], ranges);
    focusDecorationIndexByEditor.set(editor, focusPulseIndex);
  };

  const updateEditor = (editor) => {
    if (!editor) {
      return;
    }

    if (!extensionEnabled) {
      editor.setDecorations(awaitDecoration, []);
      focusRangesByEditor.delete(editor);
      clearFocusDecoration(editor);
      return;
    }

    const documentText = editor.document.getText();
    const awaitLineNumbers = findUnresolvedAwaitLines(documentText);
    const awaitRanges = awaitLineNumbers.map((lineNumber) => {
      const line = editor.document.lineAt(lineNumber);
      return new vscode.Range(
        lineNumber,
        line.firstNonWhitespaceCharacterIndex,
        lineNumber,
        line.text.length
      );
    });

    const focusRanges = findCurrentFocusRanges(documentText).map(
      ({ lineNumber, startCharacter, endCharacter }) =>
        new vscode.Range(
          lineNumber,
          startCharacter,
          lineNumber,
          endCharacter
        )
    );

    editor.setDecorations(awaitDecoration, awaitRanges);

    if (focusRanges.length === 0) {
      focusRangesByEditor.delete(editor);
      clearFocusDecoration(editor);
      return;
    }

    focusRangesByEditor.set(editor, focusRanges);
    renderFocusDecoration(editor, focusPulseEnabled);
  };

  const updateVisibleEditors = () => {
    const visibleEditors = new Set(vscode.window.visibleTextEditors);

    Array.from(focusRangesByEditor.keys())
      .filter((editor) => !visibleEditors.has(editor))
      .forEach((editor) => {
        focusRangesByEditor.delete(editor);
        focusDecorationIndexByEditor.delete(editor);
      });

    vscode.window.visibleTextEditors.forEach(updateEditor);
  };

  const completeDoneOwners = (event, previousText) => {
    const currentText = event.document.getText();
    const newDoneLineNumbers = findNewDoneLineNumbers(
      previousText,
      currentText
    );
    const ownerEdits = findDoneOwnerEdits(
      currentText,
      new Set(newDoneLineNumbers)
    );

    if (ownerEdits.length === 0) {
      return;
    }

    const workspaceEdit = new vscode.WorkspaceEdit();

    ownerEdits.forEach(
      ({ lineNumber, startCharacter, endCharacter, newText }) => {
        workspaceEdit.replace(
          event.document.uri,
          new vscode.Range(
            lineNumber,
            startCharacter,
            lineNumber,
            endCharacter
          ),
          newText
        );
      }
    );

    void vscode.workspace.applyEdit(workspaceEdit);
  };

  const pulseTimer = setInterval(() => {
    if (!extensionEnabled || !focusPulseEnabled) {
      return;
    }

    focusPulseIndex = (focusPulseIndex + 1) % focusPulseStepCount;

    focusRangesByEditor.forEach((_, editor) => {
      renderFocusDecoration(editor, true);
    });
  }, focusPulseIntervalMilliseconds);

  context.subscriptions.push(
    awaitDecoration,
    focusStaticDecoration,
    ...focusPulseDecorations,
    {
      dispose: () => clearInterval(pulseTimer),
    },
    vscode.window.onDidChangeActiveTextEditor(updateEditor),
    vscode.window.onDidChangeVisibleTextEditors(updateVisibleEditors),
    vscode.workspace.onDidOpenTextDocument(rememberDocument),
    vscode.workspace.onDidCloseTextDocument((document) => {
      documentTextByUri.delete(documentKey(document));
    }),
    vscode.workspace.onDidChangeTextDocument((event) => {
      const key = documentKey(event.document);
      const currentText = event.document.getText();
      const previousText = documentTextByUri.get(key) ?? currentText;
      documentTextByUri.set(key, currentText);

      if (extensionEnabled) {
        completeDoneOwners(event, previousText);
      }

      vscode.window.visibleTextEditors
        .filter((editor) => editor.document === event.document)
        .forEach(updateEditor);
    }),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration(configurationSection)) {
        refreshConfiguration();
        vscode.window.visibleTextEditors.forEach(clearFocusDecoration);
        updateVisibleEditors();
      }
    })
  );

  updateVisibleEditors();
};

const deactivate = () => {};

module.exports = {
  activate,
  deactivate,
};

