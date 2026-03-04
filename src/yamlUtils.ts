import * as fs from 'fs';
import * as path from 'path';

export interface FlutterDependencyBean {
    packageName: string;
    currentVersion: string;
}

/**
 * Parse pubspec.yaml to extract dependencies
 */
export function getDependencies(yamlContent: string): FlutterDependencyBean[] {
    const dependencies: FlutterDependencyBean[] = [];
    const lines = yamlContent.split('\n');

    let inDependencies = false;
    let inDevDependencies = false;

    for (const line of lines) {
        const trimmed = line.trim();

        if (trimmed === 'dependencies:') {
            inDependencies = true;
            inDevDependencies = false;
            continue;
        }
        if (trimmed === 'dev_dependencies:') {
            inDependencies = false;
            inDevDependencies = true;
            continue;
        }
        // Exit section if a new top-level key is found
        if (!line.startsWith(' ') && !line.startsWith('\t') && trimmed.endsWith(':') && trimmed !== 'dependencies:' && trimmed !== 'dev_dependencies:') {
            inDependencies = false;
            inDevDependencies = false;
            continue;
        }

        if (inDependencies || inDevDependencies) {
            // Match patterns like "  json_annotation: ^4.5.0" or "  json_annotation: 4.5.0"
            const match = trimmed.match(/^(\w+):\s*[\^~]?(.+)$/);
            if (match && !trimmed.startsWith('#')) {
                dependencies.push({
                    packageName: match[1],
                    currentVersion: match[2].trim(),
                });
            }
        }
    }

    return dependencies;
}

/**
 * Check which dependencies are missing from pubspec.yaml
 */
export function getMissingDependencies(workspacePath: string): { hasJsonAnnotation: boolean; hasJsonSerializable: boolean; hasBuildRunner: boolean } {
    const result = { hasJsonAnnotation: false, hasJsonSerializable: false, hasBuildRunner: false };

    try {
        const pubspecPath = path.join(workspacePath, 'pubspec.yaml');
        if (!fs.existsSync(pubspecPath)) {
            return result;
        }
        const yamlContent = fs.readFileSync(pubspecPath, 'utf-8');
        const deps = getDependencies(yamlContent);

        for (const dep of deps) {
            if (dep.packageName === 'json_annotation') {
                result.hasJsonAnnotation = true;
            }
            if (dep.packageName === 'json_serializable') {
                result.hasJsonSerializable = true;
            }
            if (dep.packageName === 'build_runner') {
                result.hasBuildRunner = true;
            }
        }
    } catch (e) {
        // ignore
    }

    return result;
}
