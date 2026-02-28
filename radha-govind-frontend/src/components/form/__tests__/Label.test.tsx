import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import Label from '../Label';

describe('Label component', () => {
    test('renders label text', () => {
        render(<Label>Email Address</Label>);
        expect(screen.getByText('Email Address')).toBeInTheDocument();
    });

    test('sets htmlFor attribute', () => {
        render(<Label htmlFor="email-field">Email</Label>);
        const label = screen.getByText('Email');
        expect(label).toHaveAttribute('for', 'email-field');
    });

    test('applies custom className', () => {
        render(<Label className="custom-label">Custom Label</Label>);
        expect(screen.getByText('Custom Label')).toHaveClass('custom-label');
    });
});
