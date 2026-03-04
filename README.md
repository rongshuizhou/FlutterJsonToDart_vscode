# FlutterJsonToDart (VS Code / Windsurf / Cursor)

A VS Code extension that generates Dart data classes annotated with `json_serializable` from JSON data.

Ported from the [FlutterJsonToDart](https://github.com/feicien/FlutterJsonToDart) Android Studio plugin.

## 简介

这是一个可以自动把 `JSON` 解析为 `Dart` 模型类的 `VS Code` / `Windsurf` / `Cursor` 扩展。

它采用的是官方推荐的 `json_serializable` 方案，具体使用可以参考这篇博客 [Flutter json_serializable 解析 JSON 使用详解](https://juejin.cn/post/7175793535081529402)

### 功能

- 自动生成带 `@JsonSerializable` 注解的 Dart 模型类
- 自动在 `pubspec.yaml` 文件中添加依赖（`json_annotation`、`json_serializable`、`build_runner`）
- 自动执行解析生成命令：`dart run build_runner build --delete-conflicting-outputs`
- 支持 FVM
- 实时预览生成的 Dart 代码

### 选项

| 选项 | 说明 | 默认值 |
|------|------|--------|
| createToJson | 生成 toJson 方法 | ✅ |
| defaultValue | 为字段添加默认值 | ❌ |
| useJsonKeyName | 为 snake_case 字段添加 @JsonKey name 注解 | ✅ |
| explicitToJson | 添加 explicitToJson: true | ✅ |
| fieldRename | 添加 fieldRename: FieldRename.none | ❌ |
| copyWith | 生成 copyWith 方法 | ❌ |
| runBuildRunner | 生成后自动运行 build_runner | ✅ |
| supportFvm | 使用 FVM 执行命令 | ❌ |

## 安装

### 方式一：从 VSIX 文件安装（本地安装）

1. 下载最新的 `.vsix` 文件（从 [Releases](https://github.com/rongshuizhou/FlutterJsonToDart_vscode/releases) 页面）
2. 打开 VS Code / Windsurf / Cursor
3. 按 `⇧⌘X`（macOS）或 `Ctrl+Shift+X`（Windows/Linux）打开扩展面板
4. 点击右上角 `...` → **Install from VSIX...**
5. 选择下载的 `.vsix` 文件
6. 重启编辑器

### 方式二：从源码构建安装

```bash
# 1. 克隆项目
git clone https://github.com/rongshuizhou/FlutterJsonToDart_vscode.git
cd FlutterJsonToDart_vscode

# 2. 安装依赖
npm install

# 3. 编译
npm run compile

# 4. 打包成 .vsix 文件
npx @vscode/vsce package --allow-missing-repository

# 5. 安装生成的 .vsix 文件
# 在 VS Code / Windsurf / Cursor 中：扩展 → ... → Install from VSIX...
```

## 使用

### 生成 Dart 模型类

1. 在文件浏览器中，**右键点击一个文件夹**
2. 选择 **FlutterJsonToDart**
3. 在弹出的面板中：
   - 输入 **Class Name**（如 `UserInfo`）
   - 在左侧输入框粘贴 **JSON** 数据
   - 右侧会实时预览生成的 Dart 代码
   - 根据需要勾选选项
   - 点击 **Generate** 按钮
4. Dart 文件会自动生成到目标文件夹，终端会自动执行依赖添加和 `build_runner` 命令

### 快捷键

| 快捷键 | 功能 |
|--------|------|
| `Alt+B` | 运行 `dart run build_runner build` |
| `Alt+W` | 运行 `dart run build_runner watch` |

### 命令面板

按 `⌘⇧P`（macOS）或 `Ctrl+Shift+P`（Windows/Linux），输入 `FlutterJsonToDart`：

- **FlutterJsonToDart** — 生成 Dart 模型类
- **FlutterJsonToDart: Run Build Runner** — 运行 build_runner build
- **FlutterJsonToDart: Run Build Runner Watch** — 运行 build_runner watch
- **FlutterJsonToDart: Run Build Runner (FVM)** — 使用 FVM 运行 build_runner build
- **FlutterJsonToDart: Run Build Runner Watch (FVM)** — 使用 FVM 运行 build_runner watch

### 修改默认设置

打开 **Settings**（`⌘,`），搜索 `flutterJsonToDart`，可修改所有选项的默认值。

## 示例

输入 JSON：
```json
{
  "user_name": "test",
  "age": 18,
  "is_vip": true,
  "address": {
    "city": "Beijing",
    "street": "Main St"
  }
}
```

生成 Dart 代码：
```dart
import 'package:json_annotation/json_annotation.dart';

part 'user_info.g.dart';

@JsonSerializable(explicitToJson: true)
class UserInfo {
  @JsonKey(name: 'user_name')
  final String? userName;
  final int? age;
  @JsonKey(name: 'is_vip')
  final bool? isVip;
  final Address? address;

  const UserInfo({
    this.userName,
    this.age,
    this.isVip,
    this.address,
  });

  factory UserInfo.fromJson(Map<String, dynamic> json) =>
      _$UserInfoFromJson(json);

  Map<String, dynamic> toJson() => _$UserInfoToJson(this);
}

@JsonSerializable(explicitToJson: true)
class Address {
  final String? city;
  final String? street;

  const Address({
    this.city,
    this.street,
  });

  factory Address.fromJson(Map<String, dynamic> json) =>
      _$AddressFromJson(json);

  Map<String, dynamic> toJson() => _$AddressToJson(this);
}
```

## 更新日志

### 1.1.4
- 初始版本，从 Android Studio 插件移植到 VS Code / Windsurf / Cursor

## 感谢

本项目参考了 [FlutterJsonToDart](https://github.com/feicien/FlutterJsonToDart) Android Studio 插件的功能和代码，在此向原作者 [feicien](https://github.com/feicien) 表示感谢。

## License

[MIT](LICENSE)
