import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import ComponentCard from '../ComponentCard';

describe('ComponentCard component', () => {
    test('renders title and children', () => {
        render(
            <ComponentCard title="My Card">
                <p>Card Content</p>
            </ComponentCard>
        );
        expect(screen.getByText('My Card')).toBeInTheDocument();
        expect(screen.getByText('Card Content')).toBeInTheDocument();
    });

    test('renders description when provided', () => {
        render(
            <ComponentCard title="My Card" desc="A useful description">
                <p>Content</p>
            </ComponentCard>
        );
        expect(screen.getByText('A useful description')).toBeInTheDocument();
    });

    test('does not render description when desc is empty', () => {
        render(
            <ComponentCard title="My Card" desc="">
                <p>Content</p>
            </ComponentCard>
        );
        // The desc paragraph should not appear since desc is empty string (falsy)
        expect(screen.queryByText('A useful description')).not.toBeInTheDocument();
    });

    test('applies custom className', () => {
        const { container } = render(
            <ComponentCard title="My Card" className="custom-class">
                <p>Content</p>
            </ComponentCard>
        );
        expect(container.firstChild).toHaveClass('custom-class');
    });
});
