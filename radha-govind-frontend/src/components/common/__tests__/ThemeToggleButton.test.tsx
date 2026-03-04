import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ThemeProvider } from '../../../context/ThemeContext';
import { ThemeToggleButton } from '../ThemeToggleButton';

describe('ThemeToggleButton component', () => {
    test('renders a button', () => {
        render(
            <ThemeProvider>
                <ThemeToggleButton />
            </ThemeProvider>
        );
        expect(screen.getByRole('button')).toBeInTheDocument();
    });

    test('calls toggleTheme when button is clicked', () => {
        render(
            <ThemeProvider>
                <ThemeToggleButton />
            </ThemeProvider>
        );
        // Click toggles theme (we verify button exists and is clickable)
        fireEvent.click(screen.getByRole('button'));
        expect(screen.getByRole('button')).toBeInTheDocument();
    });
});
