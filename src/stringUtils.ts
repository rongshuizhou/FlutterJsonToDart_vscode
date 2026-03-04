/**
 * Convert UpperCamel or lowerCamel to lower_underscore for file names
 */
export function getFileName(className: string): string {
    // UpperCamel -> lower_underscore
    return className
        .replace(/([A-Z])/g, (match, p1, offset) => {
            return (offset > 0 ? '_' : '') + p1.toLowerCase();
        })
        .replace(/^_/, '');
}

/**
 * Convert to UpperCamelCase for class names
 */
export function getClassName(name: string): string {
    if (!name || name.length === 0) {
        return name;
    }
    // If contains underscore, convert from lower_underscore to UpperCamel
    if (name.includes('_')) {
        return name
            .split('_')
            .map(part => part.charAt(0).toUpperCase() + part.slice(1))
            .join('');
    }
    // Ensure first letter is uppercase
    return name.charAt(0).toUpperCase() + name.slice(1);
}

/**
 * Convert LOWER_UNDERSCORE to lowerCamelCase
 */
export function toLowerCamel(snakeCase: string): string {
    const parts = snakeCase.split('_');
    return parts[0] + parts.slice(1).map(p => p.charAt(0).toUpperCase() + p.slice(1)).join('');
}

/**
 * Convert lowerCamel to UpperCamel
 */
export function toUpperCamel(name: string): string {
    if (!name || name.length === 0) {
        return name;
    }
    return name.charAt(0).toUpperCase() + name.slice(1);
}
