export const LANGUAGES=Object.freeze(['pt','en','es','zh','th','ru','ja','fr','ko','yue','hi','ar','bn','de','it','id','vi','tr','ur']);
export const supportedLanguage=value=>LANGUAGES.includes(value);
// Soniox groups Cantonese recognition under Chinese; never send unsupported yue.
export const sonioxLanguage=value=>value==='yue'?'zh':value;
