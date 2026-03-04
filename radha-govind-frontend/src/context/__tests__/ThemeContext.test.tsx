import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ThemeProvider, useTheme } from '../ThemeContext';

const ThemeTestConsumer = () => {
    const { theme, toggleTheme } = useTheme();
    return (
        <div>
            <span data-testid="theme">{theme}</span>
            <button onClick={toggleTheme}>Toggle Theme</button>
        </div>
    );
};

describe('ThemeContext', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    test('provides default light theme', () => {
        render(
            <ThemeProvider>
                <ThemeTestConsumer />
            </ThemeProvider>
        );
        expect(screen.getByTestId('theme')).toHaveTextContent('light');
    });

    test('toggleTheme switches between light and dark', () => {
        render(
            <ThemeProvider>
                <ThemeTestConsumer />
            </ThemeProvider>
        );
        fireEvent.click(screen.getByText('Toggle Theme'));
        expect(screen.getByTestId('theme')).toHaveTextContent('dark');
        fireEvent.click(screen.getByText('Toggle Theme'));
        expect(screen.getByTestId('theme')).toHaveTextContent('light');
    });

    test('throws error when used outside ThemeProvider', () => {
        const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => { });
        expect(() => render(<ThemeTestConsumer />)).toThrow('useTheme must be used within a ThemeProvider');
        consoleSpy.mockRestore();
    });
});
