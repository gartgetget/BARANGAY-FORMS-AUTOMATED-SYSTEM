declare module '*.css';

declare module '*.png' {
  const assetUrl: string;
  export default assetUrl;
}

declare module '*.mp4' {
  const assetUrl: string;
  export default assetUrl;
}
