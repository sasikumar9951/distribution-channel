import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import AvatarText from '../AvatarText';

describe('AvatarText component', () => {
    test('renders initials from a single name', () => {
        render(<AvatarText name="Alice" />);
        expect(screen.getByText('A')).toBeInTheDocument();
    });

    test('renders initials from a full name', () => {
        render(<AvatarText name="John Doe" />);
        expect(screen.getByText('JD')).toBeInTheDocument();
    });

    test('renders at most 2 initials from multi-word names', () => {
        render(<AvatarText name="Alice Bob Charlie" />);
        expect(screen.getByText('AB')).toBeInTheDocument();
    });

    test('renders with custom className', () => {
        const { container } = render(<AvatarText name="Test" className="custom-class" />);
        expect(container.firstChild).toHaveClass('custom-class');
    });
});
