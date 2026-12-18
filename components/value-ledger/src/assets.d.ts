declare module '*.css';
declare module '*.webp' {
  const image: string | { src: string };
  export default image;
}
