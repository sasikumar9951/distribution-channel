import fs from 'node:fs';
import path from 'node:path';

const backendDir = String.raw`c:\Users\SASIKUMAR\Downloads\distribution-channel-main (2)\distribution-channel-main\Radha-Govind-Distribution\radha-govind-backend`;
const frontendDir = String.raw`c:\Users\SASIKUMAR\Downloads\distribution-channel-main (2)\distribution-channel-main\Radha-Govind-Distribution\radha-govind-frontend`;

function fixBackendImports() {
    const files = [
        'fix_tests.js', 'fix_tests2.js', 'fix_tests3.js', 'fix_tests4.js',
        'fix_tests5.js', 'fix_tests6.js', 'fix_tests7.js', 'fix_tests8.js',
        'run_coverage.js', 'run_test.js', 'run_test2.js'
    ];

    for (const file of files) {
        const filePath = path.join(backendDir, file);
        if (fs.existsSync(filePath)) {
            let content = fs.readFileSync(filePath, 'utf8');
            content = content.replaceAll(/from\s+['"]fs['"]/g, "from 'node:fs'");
            content = content.replaceAll(/from\s+['"]path['"]/g, "from 'node:path'");
            content = content.replaceAll(/from\s+['"]url['"]/g, "from 'node:url'");
            content = content.replaceAll(/from\s+['"]child_process['"]/g, "from 'node:child_process'");

            content = content.replaceAll(/require\s*\(\s*['"]fs['"]\s*\)/g, "require('node:fs')");
            content = content.replaceAll(/require\s*\(\s*['"]path['"]\s*\)/g, "require('node:path')");
            content = content.replaceAll(/require\s*\(\s*['"]url['"]\s*\)/g, "require('node:url')");
            content = content.replaceAll(/require\s*\(\s*['"]child_process['"]\s*\)/g, "require('node:child_process')");

            fs.writeFileSync(filePath, content, 'utf8');
            console.log(`Fixed imports in ${file}`);
        }
    }
}

function fixFrontendFormEvents() {
    const files = [
        'src/app/(admin)/freight-management/add-freight/page.tsx',
        'src/app/(admin)/location-management/page.tsx',
        'src/app/(admin)/master-database/products/page.tsx',
        'src/app/(auth)/signin/page.tsx',
        'src/components/auth/SignInForm.tsx',
        'src/components/form/Form.tsx'
    ];

    for (const file of files) {
        const filePath = path.join(frontendDir, file);
        if (fs.existsSync(filePath)) {
            let content = fs.readFileSync(filePath, 'utf8');

            // Fix usages of React.FormEvent
            content = content.replaceAll(/e:\s*React\.FormEvent\b(?!<)/g, "e: React.SyntheticEvent<HTMLFormElement>");
            content = content.replaceAll(/event:\s*React\.FormEvent\b(?!<)/g, "event: React.SyntheticEvent<HTMLFormElement>");

            // Fix Form.tsx specific
            if (file.endsWith('Form.tsx')) {
                content = content.replaceAll(/import\s+React,\s*{\s*FC,\s*ReactNode,\s*FormEvent\s*}\s*from\s+['"]react['"];/, 'import React, { FC, ReactNode } from "react";');
                content = content.replaceAll(/event:\s*FormEvent<HTMLFormElement>/g, "event: React.SyntheticEvent<HTMLFormElement>");
            }

            fs.writeFileSync(filePath, content, 'utf8');
            console.log(`Fixed FormEvent in ${file}`);
        }
    }
}

fixBackendImports();
fixFrontendFormEvents();
