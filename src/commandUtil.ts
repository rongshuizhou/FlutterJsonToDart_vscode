import * as vscode from 'vscode';
import { getMissingDependencies } from './yamlUtils';

/**
 * Get the build runner command
 */
function getBuildRunnerCommand(supportFvm: boolean, isWatch: boolean): string {
    return (supportFvm ? 'fvm ' : '') + 'dart run build_runner ' + (isWatch ? 'watch' : 'build') + ' --delete-conflicting-outputs';
}

/**
 * Get the dependency add command if dependencies are missing
 */
function getDependencyCommand(workspacePath: string, supportFvm: boolean): string | null {
    const { hasJsonAnnotation, hasJsonSerializable, hasBuildRunner } = getMissingDependencies(workspacePath);

    if (hasJsonAnnotation && hasJsonSerializable && hasBuildRunner) {
        return null;
    }

    let cmd = supportFvm ? 'fvm dart pub add' : 'dart pub add';

    if (!hasJsonAnnotation) {
        cmd += ' json_annotation';
    }
    if (!hasJsonSerializable) {
        cmd += ' dev:json_serializable';
    }
    if (!hasBuildRunner) {
        cmd += ' dev:build_runner';
    }

    return cmd;
}

/**
 * Execute commands in the integrated terminal
 */
function executeInTerminal(commands: string[]): void {
    if (commands.length === 0) {
        return;
    }

    const terminal = vscode.window.createTerminal('FlutterJsonToDart');
    terminal.show();

    for (const cmd of commands) {
        terminal.sendText(cmd);
    }
}

/**
 * Run flutter pub add + build_runner (called after generating dart file)
 */
export function runFlutterPubRun(): void {
    const config = vscode.workspace.getConfiguration('flutterJsonToDart');
    const supportFvm = config.get<boolean>('supportFvm', false);
    const runBuildRunner = config.get<boolean>('runBuildRunner', true);

    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders || workspaceFolders.length === 0) {
        return;
    }
    const workspacePath = workspaceFolders[0].uri.fsPath;

    const commands: string[] = [];

    const depCmd = getDependencyCommand(workspacePath, supportFvm);
    if (depCmd) {
        commands.push(depCmd);
    }

    if (runBuildRunner) {
        commands.push(getBuildRunnerCommand(supportFvm, false));
    }

    executeInTerminal(commands);
}

/**
 * Run build_runner build or watch command
 */
export function runBuildRunnerCommandWatch(supportFvm: boolean, isWatch: boolean): void {
    const commands = [getBuildRunnerCommand(supportFvm, isWatch)];
    executeInTerminal(commands);
}
