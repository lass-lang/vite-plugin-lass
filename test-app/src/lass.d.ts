// Type declarations for .lass file imports
declare module '*.lass';

// CSS Modules support for .module.lass files
declare module '*.module.lass' {
  const classes: { readonly [key: string]: string };
  export default classes;
}
