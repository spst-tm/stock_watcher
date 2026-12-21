import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { PropsWithChildren } from 'react';
import { tokens } from '@spst-tm/spica';

const bg = tokens.color.dark['bg-100'];

/**
 * Web の HTML の外枠。SPICA の指定どおり書体を CSS（jsDelivr / Google Fonts）で読み込み、ダーク専用にする。
 * Expo SDK 58 では headNodes / bodyNodes（RN Web のスタイル・スクリプト）を自分で差し込む必要がある。
 */
export default function Root({ children }: PropsWithChildren) {
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } = useServerDocumentContext();
  return (
    <html {...htmlAttributes} lang="ja" data-theme="dark">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <meta name="theme-color" content={bg} />
        <meta name="color-scheme" content="dark" />
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/gen-interface-jp@0.8.1/cdn/400.css" />
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/gen-interface-jp@0.8.1/cdn/700.css" />
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/gen-interface-jp@0.8.1/cdn/800.css" />
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/gen-interface-jp@0.8.1/cdn/display-800.css" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400;500&family=M+PLUS+1+Code:wght@400;700&display=swap"
        />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: `html,body{background:${bg};}body{text-autospace:normal;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;}` }} />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
