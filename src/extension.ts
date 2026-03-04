import * as vscode from 'vscode';
import { JsonToDartPanel } from './webviewPanel';
import { runFlutterPubRun, runBuildRunnerCommandWatch } from './commandUtil';

export function activate(context: vscode.ExtensionContext) {

    // Main command: generate Dart data class from JSON
    const generateCmd = vscode.commands.registerCommand('flutterJsonToDart.generate', async (uri: vscode.Uri) => {
        if (!uri) {
            vscode.window.showErrorMessage('Please right-click on a folder to use FlutterJsonToDart');
            return;
        }

        const panel = vscode.window.createWebviewPanel(
            'flutterJsonToDart',
            'Generate Dart Data Class',
            vscode.ViewColumn.One,
            { enableScripts: true, retainContextWhenHidden: true }
        );

        const config = vscode.workspace.getConfiguration('flutterJsonToDart');
        const settings = {
            createToJson: config.get<boolean>('createToJson', true),
            defaultValue: config.get<boolean>('defaultValue', false),
            useJsonKeyName: config.get<boolean>('useJsonKeyName', true),
            explicitToJson: config.get<boolean>('explicitToJson', true),
            fieldRename: config.get<boolean>('fieldRename', false),
            copyWith: config.get<boolean>('copyWith', false),
            runBuildRunner: config.get<boolean>('runBuildRunner', true),
            supportFvm: config.get<boolean>('supportFvm', false),
        };

        const { generateDartClassesToString } = await import('./jsonHelper');
        const { getFileName } = await import('./stringUtils');

        panel.webview.html = getWebviewHtml();

        // Send initial settings
        panel.webview.postMessage({ command: 'settingsLoaded', settings });

        panel.webview.onDidReceiveMessage(async (message) => {
            switch (message.command) {
                case 'getSettings':
                    panel.webview.postMessage({ command: 'settingsLoaded', settings });
                    break;

                case 'preview': {
                    try {
                        const result = generateDartClassesToString(
                            message.className, message.jsonText, message.settings
                        );
                        panel.webview.postMessage({ command: 'previewResult', dartCode: result });
                    } catch {
                        panel.webview.postMessage({ command: 'previewResult', dartCode: '' });
                    }
                    break;
                }

                case 'generate': {
                    try {
                        const dartContent = generateDartClassesToString(
                            message.className, message.jsonText, message.settings
                        );

                        // Save settings (ignore errors if settings.json has unsaved changes)
                        const s = message.settings;
                        try {
                            const cfg = vscode.workspace.getConfiguration('flutterJsonToDart');
                            await cfg.update('createToJson', s.createToJson, vscode.ConfigurationTarget.Global);
                            await cfg.update('defaultValue', s.defaultValue, vscode.ConfigurationTarget.Global);
                            await cfg.update('useJsonKeyName', s.useJsonKeyName, vscode.ConfigurationTarget.Global);
                            await cfg.update('explicitToJson', s.explicitToJson, vscode.ConfigurationTarget.Global);
                            await cfg.update('fieldRename', s.fieldRename, vscode.ConfigurationTarget.Global);
                            await cfg.update('copyWith', s.copyWith, vscode.ConfigurationTarget.Global);
                            await cfg.update('runBuildRunner', s.runBuildRunner, vscode.ConfigurationTarget.Global);
                            await cfg.update('supportFvm', s.supportFvm, vscode.ConfigurationTarget.Global);
                        } catch {
                            // Settings file may have unsaved changes, skip saving
                        }

                        // Write dart file
                        const fileName = getFileName(message.className);
                        const fileUri = vscode.Uri.joinPath(uri, `${fileName}.dart`);
                        await vscode.workspace.fs.writeFile(fileUri, Buffer.from(dartContent, 'utf-8'));

                        vscode.window.showInformationMessage('Dart Data Class file generated successful');
                        panel.dispose();

                        // Run commands
                        if (s.runBuildRunner) {
                            runFlutterPubRun();
                        }
                    } catch (e: any) {
                        vscode.window.showErrorMessage('Error: ' + e.message);
                    }
                    break;
                }

                case 'cancel':
                    panel.dispose();
                    break;
            }
        });
    });

    // Run Build Runner
    const runBuildCmd = vscode.commands.registerCommand('flutterJsonToDart.runBuild', () => {
        runBuildRunnerCommandWatch(false, false);
    });

    // Run Build Runner Watch
    const runWatchCmd = vscode.commands.registerCommand('flutterJsonToDart.runWatch', () => {
        runBuildRunnerCommandWatch(false, true);
    });

    // Run Build Runner (FVM)
    const runBuildFvmCmd = vscode.commands.registerCommand('flutterJsonToDart.runBuildFvm', () => {
        runBuildRunnerCommandWatch(true, false);
    });

    // Run Build Runner Watch (FVM)
    const runWatchFvmCmd = vscode.commands.registerCommand('flutterJsonToDart.runWatchFvm', () => {
        runBuildRunnerCommandWatch(true, true);
    });

    context.subscriptions.push(generateCmd, runBuildCmd, runWatchCmd, runBuildFvmCmd, runWatchFvmCmd);
}

export function deactivate() {}

function getWebviewHtml(): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>FlutterJsonToDart</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            font-family: var(--vscode-font-family);
            font-size: var(--vscode-font-size);
            color: var(--vscode-foreground);
            background: var(--vscode-editor-background);
            padding: 16px;
            height: 100vh;
            display: flex;
            flex-direction: column;
        }
        .header {
            display: flex;
            align-items: center;
            gap: 12px;
            margin-bottom: 12px;
        }
        .header label { white-space: nowrap; font-weight: bold; }
        .header input {
            flex: 1;
            padding: 6px 10px;
            background: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border: 1px solid var(--vscode-input-border);
            border-radius: 4px;
            font-size: 14px;
        }
        .settings {
            display: flex;
            flex-wrap: wrap;
            gap: 8px 20px;
            margin-bottom: 12px;
            padding: 8px 12px;
            background: var(--vscode-sideBar-background);
            border-radius: 4px;
        }
        .settings label {
            display: flex;
            align-items: center;
            gap: 4px;
            cursor: pointer;
            font-size: 13px;
        }
        .settings input[type="checkbox"] { accent-color: var(--vscode-focusBorder); }
        .editor-container {
            flex: 1;
            display: flex;
            gap: 12px;
            min-height: 0;
        }
        .panel {
            flex: 1;
            display: flex;
            flex-direction: column;
            min-width: 0;
        }
        .panel-title {
            font-weight: bold;
            margin-bottom: 4px;
            font-size: 13px;
            color: var(--vscode-descriptionForeground);
        }
        textarea {
            flex: 1;
            padding: 10px;
            background: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border: 1px solid var(--vscode-input-border);
            border-radius: 4px;
            font-family: var(--vscode-editor-font-family), monospace;
            font-size: 13px;
            resize: none;
            line-height: 1.5;
            tab-size: 2;
        }
        textarea:focus { outline: 1px solid var(--vscode-focusBorder); }
        .footer {
            display: flex;
            justify-content: flex-end;
            gap: 8px;
            margin-top: 12px;
        }
        button {
            padding: 8px 20px;
            border: none;
            border-radius: 4px;
            cursor: pointer;
            font-size: 14px;
        }
        .btn-primary {
            background: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
        }
        .btn-primary:hover { background: var(--vscode-button-hoverBackground); }
        .btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }
        .btn-secondary {
            background: var(--vscode-button-secondaryBackground);
            color: var(--vscode-button-secondaryForeground);
        }
        .error-text {
            color: var(--vscode-errorForeground);
            font-size: 12px;
            margin-top: 4px;
            min-height: 18px;
        }
    </style>
</head>
<body>
    <div class="header">
        <label>Class Name:</label>
        <input type="text" id="className" placeholder="e.g. UserInfo" />
    </div>
    <div class="settings">
        <label><input type="checkbox" id="createToJson"> createToJson</label>
        <label><input type="checkbox" id="defaultValue"> defaultValue</label>
        <label><input type="checkbox" id="useJsonKeyName"> useJsonKeyName</label>
        <label><input type="checkbox" id="explicitToJson"> explicitToJson</label>
        <label><input type="checkbox" id="fieldRename"> fieldRename</label>
        <label><input type="checkbox" id="copyWith"> copyWith</label>
        <label><input type="checkbox" id="runBuildRunner"> runBuildRunner</label>
        <label><input type="checkbox" id="supportFvm"> supportFvm</label>
    </div>
    <div class="editor-container">
        <div class="panel">
            <div class="panel-title">JSON Input</div>
            <textarea id="jsonInput" placeholder='Paste your JSON here...'></textarea>
        </div>
        <div class="panel">
            <div class="panel-title">Dart Output (Preview)</div>
            <textarea id="dartOutput" readonly></textarea>
        </div>
    </div>
    <div class="error-text" id="errorText"></div>
    <div class="footer">
        <button class="btn-secondary" id="cancelBtn">Cancel</button>
        <button class="btn-primary" id="generateBtn" disabled>Generate</button>
    </div>
    <script>
        const vscode = acquireVsCodeApi();
        const classNameInput = document.getElementById('className');
        const jsonInput = document.getElementById('jsonInput');
        const dartOutput = document.getElementById('dartOutput');
        const generateBtn = document.getElementById('generateBtn');
        const cancelBtn = document.getElementById('cancelBtn');
        const errorText = document.getElementById('errorText');
        const checkboxIds = ['createToJson','defaultValue','useJsonKeyName','explicitToJson','fieldRename','copyWith','runBuildRunner','supportFvm'];

        function getSettings() {
            const s = {};
            checkboxIds.forEach(id => { s[id] = document.getElementById(id).checked; });
            return s;
        }
        function isValidJson(str) {
            try { const p = JSON.parse(str); return typeof p === 'object' && p !== null; }
            catch { return false; }
        }
        function updatePreview() {
            const cn = classNameInput.value.trim();
            const jt = jsonInput.value.trim();
            if (!cn) { errorText.textContent='Please input Class name'; generateBtn.disabled=true; dartOutput.value=''; return; }
            if (!jt) { errorText.textContent='Please input JSON text'; generateBtn.disabled=true; dartOutput.value=''; return; }
            if (!isValidJson(jt)) { errorText.textContent='Please check the JSON text is correct'; generateBtn.disabled=true; dartOutput.value=''; return; }
            errorText.textContent='';
            generateBtn.disabled=false;
            vscode.postMessage({command:'preview',className:cn,jsonText:jt,settings:getSettings()});
        }
        classNameInput.addEventListener('input', updatePreview);
        jsonInput.addEventListener('input', updatePreview);
        checkboxIds.forEach(id => document.getElementById(id).addEventListener('change', updatePreview));
        generateBtn.addEventListener('click', () => {
            const cn = classNameInput.value.trim();
            const jt = jsonInput.value.trim();
            if (!cn || !jt) return;
            vscode.postMessage({command:'generate',className:cn,jsonText:jt,settings:getSettings()});
        });
        cancelBtn.addEventListener('click', () => vscode.postMessage({command:'cancel'}));
        window.addEventListener('message', event => {
            const msg = event.data;
            if (msg.command==='previewResult') dartOutput.value = msg.dartCode || '';
            else if (msg.command==='settingsLoaded') {
                const s = msg.settings;
                checkboxIds.forEach(id => { if(s[id]!==undefined) document.getElementById(id).checked = s[id]; });
                updatePreview();
            }
        });
        vscode.postMessage({command:'getSettings'});
    </script>
</body>
</html>`;
}
