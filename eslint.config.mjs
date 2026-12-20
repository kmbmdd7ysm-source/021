import js from '@eslint/js'
import ts from 'typescript-eslint'
export default ts.config({ignores:['public/vendor/**']},js.configs.recommended,...ts.configs.recommended,{rules:{'no-undef':'off','@typescript-eslint/no-unused-vars':['error',{argsIgnorePattern:'^_'}]}})
