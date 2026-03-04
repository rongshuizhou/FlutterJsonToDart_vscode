import * as vscode from 'vscode';
import { generateDartClassesToString, GeneratorSettings } from './jsonHelper';

export class JsonToDartPanel {
    public static currentPanel: JsonToDartPanel | undefined;
    private readonly _panel: vscode.WebviewPanel;
    private readonly _targetUri: vscode.Uri;
    private _disposables: vscode.Disposable[] = [];

    public static show(extensionUri: vscode.Uri, targetUri: vscode.Uri) {
        if (JsonToDartPanel.currentPanel) {
            JsonToDartPanel.currentPanel._panel.reveal(vscode.ViewColumn.One);
            return;
        }

        const panel = vscode.window.createWebviewPanel(
            'flutterJsonToDart',
            'Generate Dart Data Class',
            vscode.ViewColumn.One,
            { enableScripts: true, retainContextWhenHidden: true }
        );

        JsonToDartPanel.currentPanel = new JsonToDartPanel(panel, extensionUri, targetUri);
    }

    private constructor(panel: vscode.WebviewPanel, extensionUri: vscode.Uri, targetUri: vscode.Uri) {
        this._panel = panel;
        this._targetUri = targetUri;

        this._panel.webview.html = this._getHtmlContent();

        this._panel.onDidDispose(() => this.dispose(), null, this._disposables);

        this._panel.webview.onDidReceiveMessage(
            async (message) => {
                switch (message.command) {
                    case 'generate':
                        await this._handleGenerate(message.className, message.jsonText, message.settings);
                        break;
                    case 'preview':
                        this._handlePreview(message.className, message.jsonText, message.settings);
                        break;
                    case 'getSettings':
                        this._sendSettings();
                        break;
                }
            },
            null,
            this._disposables
        );
    }

    private _sendSettings() {
        const config = vscode.workspace.getConfiguration('flutterJsonToDart');
        this._panel.webview.postMessage({
            command: 'settingsLoaded',
            settings: {
                createToJson: config.get<boolean>('createToJson', true),
                defaultValue: config.get<boolean>('defaultValue', false),
                useJsonKeyName: config.get<boolean>('useJsonKeyName', true),
                explicitToJson: config.get<boolean>('explicitToJson', true),
                fieldRename: config.get<boolean>('fieldRename', false),
                copyWith: config.get<boolean>('copyWith', false),
                runBuildRunner: config.get<boolean>('runBuildRunner', true),
                supportFvm: config.get<boolean>('supportFvm', false),
            }
        });
    }

    private _handlePreview(className: string, jsonText: string, settings: any) {
        try {
            const generatorSettings: GeneratorSettings = {
                createToJson: settings.createToJson,
                defaultValue: settings.defaultValue,
                useJsonKeyName: settings.useJsonKeyName,
                explicitToJson: settings.explicitToJson,
                fieldRename: settings.fieldRename,
                copyWith: settings.copyWith,
            };
            const result = generateDartClassesToString(className, jsonText, generatorSettings);
            this._panel.webview.postMessage({ command: 'previewResult', dartCode: result });
        } catch {
            this._panel.webview.postMessage({ command: 'previewResult', dartCode: '' });
        }
    }

    private async _handleGenerate(className: string, jsonText: string, settings: any) {
        try {
            const generatorSettings: GeneratorSettings = {
                createToJson: settings.createToJson,
                defaultValue: settings.defaultValue,
                useJsonKeyName: settings.useJsonKeyName,
                explicitToJson: settings.explicitToJson,
                fieldRename: settings.fieldRename,
                copyWith: settings.copyWith,
            };

            const dartContent = generateDartClassesToString(className, jsonText, generatorSettings);

            // Save settings
            const config = vscode.workspace.getConfiguration('flutterJsonToDart');
            await config.update('createToJson', settings.createToJson, vscode.ConfigurationTarget.Global);
            await config.update('defaultValue', settings.defaultValue, vscode.ConfigurationTarget.Global);
            await config.update('useJsonKeyName', settings.useJsonKeyName, vscode.ConfigurationTarget.Global);
            await config.update('explicitToJson', settings.explicitToJson, vscode.ConfigurationTarget.Global);
            await config.update('fieldRename', settings.fieldRename, vscode.ConfigurationTarget.Global);
            await config.update('copyWith', settings.copyWith, vscode.ConfigurationTarget.Global);
            await config.update('runBuildRunner', settings.runBuildRunner, vscode.ConfigurationTarget.Global);
            await config.update('supportFvm', settings.supportFvm, vscode.ConfigurationTarget.Global);

            // Generate file name
            const fileName = className
                .replace(/([A-Z])/g, (match, p1, offset) => (offset > 0 ? '_' : '') + p1.toLowerCase())
                .replace(/^_/, '');

            const fileUri = vscode.Uri.joinPath(this._targetUri, `${fileName}.dart`);
            await vscode.workspace.fs.writeFile(fileUri, Buffer.from(dartContent, 'utf-8'));

            vscode.window.showInformationMessage('Dart Data Class file generated successful');

            this._panel.dispose();

            // Return settings for command execution
            this._panel.webview.postMessage({ command: 'generated' });

            return { runBuildRunner: settings.runBuildRunner, supportFvm: settings.supportFvm };
        } catch (e: any) {
            vscode.window.showErrorMessage('Error generating file: ' + e.message);
        }
    }

    public dispose() {
        JsonToDartPanel.currentPanel = undefined;
        this._panel.dispose();
        while (this._disposables.length) {
            const d = this._disposables.pop();
            if (d) { d.dispose(); }
        }
    }

    private _getHtmlContent(): string {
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
        .settings input[type="checkbox"] {
            accent-color: var(--vscode-focusBorder);
        }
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
        <label><input type="checkbox" id="createToJson" checked> createToJson</label>
        <label><input type="checkbox" id="defaultValue"> defaultValue</label>
        <label><input type="checkbox" id="useJsonKeyName" checked> useJsonKeyName</label>
        <label><input type="checkbox" id="explicitToJson" checked> explicitToJson</label>
        <label><input type="checkbox" id="fieldRename"> fieldRename</label>
        <label><input type="checkbox" id="copyWith"> copyWith</label>
        <label><input type="checkbox" id="runBuildRunner" checked> runBuildRunner</label>
        <label><input type="checkbox" id="supportFvm"> supportFvm</label>
    </div>

    <div class="editor-container">
        <div class="panel">
            <div class="panel-title">JSON Input</div>
            <textarea id="jsonInput" placeholder='Paste your JSON here...\ne.g. {"name": "test", "age": 18}'></textarea>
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

        const checkboxIds = ['createToJson', 'defaultValue', 'useJsonKeyName', 'explicitToJson', 'fieldRename', 'copyWith', 'runBuildRunner', 'supportFvm'];

        function getSettings() {
            const s = {};
            checkboxIds.forEach(id => { s[id] = document.getElementById(id).checked; });
            return s;
        }

        function isValidJson(str) {
            try {
                const parsed = JSON.parse(str);
                return typeof parsed === 'object' && parsed !== null;
            } catch { return false; }
        }

        function updatePreview() {
            const className = classNameInput.value.trim();
            const jsonText = jsonInput.value.trim();

            if (!className) {
                errorText.textContent = 'Please input Class name';
                generateBtn.disabled = true;
                dartOutput.value = '';
                return;
            }
            if (!jsonText) {
                errorText.textContent = 'Please input JSON text';
                generateBtn.disabled = true;
                dartOutput.value = '';
                return;
            }
            if (!isValidJson(jsonText)) {
                errorText.textContent = 'Please check the JSON text is correct';
                generateBtn.disabled = true;
                dartOutput.value = '';
                return;
            }

            errorText.textContent = '';
            generateBtn.disabled = false;
            vscode.postMessage({ command: 'preview', className, jsonText, settings: getSettings() });
        }

        classNameInput.addEventListener('input', updatePreview);
        jsonInput.addEventListener('input', updatePreview);
        checkboxIds.forEach(id => {
            document.getElementById(id).addEventListener('change', updatePreview);
        });

        generateBtn.addEventListener('click', () => {
            const className = classNameInput.value.trim();
            const jsonText = jsonInput.value.trim();
            if (!className || !jsonText) return;
            vscode.postMessage({ command: 'generate', className, jsonText, settings: getSettings() });
        });

        cancelBtn.addEventListener('click', () => {
            vscode.postMessage({ command: 'cancel' });
        });

        window.addEventListener('message', event => {
            const msg = event.data;
            if (msg.command === 'previewResult') {
                dartOutput.value = msg.dartCode || '';
            } else if (msg.command === 'settingsLoaded') {
                const s = msg.settings;
                checkboxIds.forEach(id => {
                    if (s[id] !== undefined) {
                        document.getElementById(id).checked = s[id];
                    }
                });
                updatePreview();
            }
        });

        // Load settings on init
        vscode.postMessage({ command: 'getSettings' });
    </script>
</body>
</html>`;
    }
}
