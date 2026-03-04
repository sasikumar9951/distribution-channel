import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ThemeProvider } from '../../../context/ThemeContext';
import ThemeTogglerTwo from '../ThemeTogglerTwo';

describe('ThemeTogglerTwo component', () => {
    test('renders a button', () => {
        render(<ThemeProvider><ThemeTogglerTwo /></ThemeProvider>);
        expect(screen.getByRole('button')).toBeInTheDocument();
    });

    test('clicking toggles theme without error', () => {
        render(<ThemeProvider><ThemeTogglerTwo /></ThemeProvider>);
        const btn = screen.getByRole('button');
        fireEvent.click(btn);
        expect(btn).toBeInTheDocument();
    });
});
