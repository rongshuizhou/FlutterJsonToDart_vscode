import { getFileName, getClassName, toLowerCamel, toUpperCamel } from './stringUtils';

export interface GeneratorSettings {
    createToJson: boolean;
    defaultValue: boolean;
    useJsonKeyName: boolean;
    explicitToJson: boolean;
    fieldRename: boolean;
    copyWith: boolean;
}

/**
 * Generate Dart classes from JSON string
 */
export function generateDartClassesToString(className: string, originalStr: string, setting: GeneratorSettings): string {
    const map = new Map<string, Map<string, any>>();

    getAllModel(className, originalStr, map);

    let sb = '';
    for (const [key, value] of map) {
        sb += generateClassContent(key, value, setting);
    }

    return "import 'package:json_annotation/json_annotation.dart';\n" +
        "\npart '" + getFileName(className) + ".g.dart';\n" +
        sb;
}

/**
 * Parse JSON and recursively find all models
 */
function getAllModel(className: string, originalStr: string, map: Map<string, Map<string, any>>): void {
    const name = getClassName(className);

    let parsed: any;
    try {
        parsed = JSON.parse(originalStr);
    } catch {
        return;
    }

    if (Array.isArray(parsed)) {
        if (parsed.length > 0) {
            getAllModel(name, JSON.stringify(parsed[0]), map);
        }
        return;
    }

    if (typeof parsed === 'object' && parsed !== null) {
        const item = new Map<string, any>();
        for (const [key, value] of Object.entries(parsed)) {
            item.set(key, fixNumberType(value));
        }
        map.set(name, item);

        for (const [key, value] of item) {
            const upperKey = toUpperCamel(key.includes('_') ? toLowerCamel(key) : key);
            const val = value;

            if (isPlainObject(val)) {
                getAllModel(upperKey, JSON.stringify(val), map);
            } else if (Array.isArray(val)) {
                if (val.length > 0) {
                    getAllModel(upperKey, JSON.stringify(val[0]), map);
                }
            }
        }
    }
}

/**
 * Fix JSON number types: distinguish int vs double
 */
function fixNumberType(value: any): any {
    if (typeof value === 'number') {
        return Number.isInteger(value) ? { __type: 'int', value } : { __type: 'double', value };
    }
    if (Array.isArray(value)) {
        return value.map(v => fixNumberType(v));
    }
    if (isPlainObject(value)) {
        const result: any = {};
        for (const [k, v] of Object.entries(value)) {
            result[k] = fixNumberType(v);
        }
        return result;
    }
    return value;
}

function isPlainObject(value: any): boolean {
    return typeof value === 'object' && value !== null && !Array.isArray(value) && !(value && value.__type);
}

function isIntType(value: any): boolean {
    return value && value.__type === 'int';
}

function isDoubleType(value: any): boolean {
    return value && value.__type === 'double';
}

/**
 * Generate Dart class content for a single model
 */
function generateClassContent(fileName1: string, item: Map<string, any>, setting: GeneratorSettings): string {
    const { createToJson, defaultValue, useJsonKeyName, explicitToJson, fieldRename, copyWith } = setting;
    const fileName = getClassName(fileName1);

    let sb = '';

    sb += '\n@JsonSerializable(';
    if (explicitToJson) {
        sb += 'explicitToJson: true';
        if (fieldRename) {
            sb += ', fieldRename: FieldRename.none';
        }
    } else {
        if (fieldRename) {
            sb += 'fieldRename: FieldRename.none';
        }
    }
    sb += ')';

    sb += '\nclass ' + fileName + ' {\n';

    // Fields
    for (const [key, value] of item) {
        let paramsType: string;
        let paramsName: string;
        const defaultValueStr = getDefaultValue(value);

        if (key.includes('_')) {
            paramsName = toLowerCamel(key);
            paramsType = getObjectType(paramsName, value, defaultValue);
            if (useJsonKeyName) {
                if (defaultValue && defaultValueStr) {
                    sb += `  @JsonKey(name: '${key}', ${defaultValueStr})\n`;
                } else {
                    sb += `  @JsonKey(name: '${key}')\n`;
                }
            } else {
                if (defaultValue && defaultValueStr) {
                    sb += `  @JsonKey(${defaultValueStr})\n`;
                }
            }
        } else {
            paramsName = key;
            paramsType = getObjectType(key, value, defaultValue);
            if (defaultValue && defaultValueStr) {
                sb += `  @JsonKey(${defaultValueStr})\n`;
            }
        }
        sb += `  final ${paramsType} ${paramsName};\n`;
    }

    // Constructor
    sb += `\n  const ${fileName}({\n`;
    for (const [key, value] of item) {
        let paramKey = key.includes('_') ? toLowerCamel(key) : key;
        const defaultValueStr = getDefaultValue(value);
        if (defaultValue && defaultValueStr) {
            sb += `    required this.${paramKey},\n`;
        } else {
            sb += `    this.${paramKey},\n`;
        }
    }
    sb += '  });\n\n';

    // fromJson
    sb += `  factory ${fileName}.fromJson(Map<String, dynamic> json) =>\n      _$${fileName}FromJson(json);\n`;

    // toJson
    if (createToJson) {
        sb += `\n  Map<String, dynamic> toJson() => _$${fileName}ToJson(this);\n`;
    }

    // copyWith
    if (copyWith) {
        sb += `\n  ${fileName} copyWith({\n`;
        for (const [key, value] of item) {
            let paramKey = key.includes('_') ? toLowerCamel(key) : key;
            const type = getObjectType(paramKey, value, false);
            sb += `    ${type} ${paramKey},\n`;
        }
        sb += `  }) {\n    return ${fileName}(\n`;
        for (const [key] of item) {
            let paramKey = key.includes('_') ? toLowerCamel(key) : key;
            sb += `      ${paramKey}: ${paramKey} ?? this.${paramKey},\n`;
        }
        sb += '    );\n  }\n';
    }

    sb += '}\n';
    return sb;
}

function getDefaultValue(value: any): string | null {
    if (typeof value === 'boolean') {
        return "defaultValue: false";
    }
    if (isDoubleType(value)) {
        return "defaultValue: 0";
    }
    if (isIntType(value)) {
        return "defaultValue: 0";
    }
    if (Array.isArray(value)) {
        return "defaultValue: []";
    }
    if (typeof value === 'string') {
        return "defaultValue: ''";
    }
    return null;
}

function getObjectType(key: string, value: any, hasDefault: boolean): string {
    const classType = toUpperCamel(key);

    if (typeof value === 'boolean') {
        return hasDefault ? 'bool' : 'bool?';
    }
    if (isDoubleType(value)) {
        return hasDefault ? 'double' : 'double?';
    }
    if (isIntType(value)) {
        return hasDefault ? 'int' : 'int?';
    }
    if (Array.isArray(value)) {
        if (value.length > 0) {
            const first = value[0];
            let innerType = classType;
            if (typeof first === 'boolean') { innerType = 'bool'; }
            else if (isDoubleType(first)) { innerType = 'double'; }
            else if (isIntType(first)) { innerType = 'int'; }
            else if (typeof first === 'string') { innerType = 'String'; }
            return hasDefault ? `List<${innerType}>` : `List<${innerType}>?`;
        }
        return hasDefault ? 'List<dynamic>' : 'List<dynamic>?';
    }
    if (isPlainObject(value)) {
        return classType + '?';
    }
    if (typeof value === 'string') {
        return hasDefault ? 'String' : 'String?';
    }
    return 'dynamic';
}
