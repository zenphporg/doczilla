---
title: Code
category: Guides
tags:
  - code
---

# {{ $frontmatter.title }}

[[toc]]

## Highlighted lines

```ts{2}
const plain = 'ordinary';
const highlighted = 'kingfisher';
```

## Focus and diff

```ts
const focused = 'nightjar'; // [!code focus]
const removed = 'oldvalue'; // [!code --]
const added = 'newvalue'; // [!code ++]
```

## Code group

::: code-group

```sh [bun]
bun add doczilla-sparrowhawk
```

```sh [npm]
npm install doczilla-sparrowhawk
```

:::

## Example of a container

````md
::: tip
This tip is example code, not a container: wigeon.
:::
````

## Code in a list

1. Run the command:

   ```sh
   echo curlew
   ```
