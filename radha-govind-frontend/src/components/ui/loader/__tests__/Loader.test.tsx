import React from 'react';
import { render } from '@testing-library/react';
import '@testing-library/jest-dom';
import Loader from '../Loader';

describe('Loader component', () => {
    test('renders a wrapper div', () => {
        const { container } = render(<Loader />);
        expect(container.firstChild).toBeInTheDocument();
    });

    test('sm size renders with wrapper div', () => {
        const { container } = render(<Loader size="sm" />);
        // The div should have some children
        expect(container.firstChild?.childNodes.length).toBeGreaterThanOrEqual(1);
    });

    test('md size (default) renders', () => {
        const { container } = render(<Loader size="md" />);
        expect(container.firstChild).toBeInTheDocument();
    });

    test('lg size renders', () => {
        const { container } = render(<Loader size="lg" />);
        expect(container.firstChild).toBeInTheDocument();
    });

    test('passes custom className to wrapper', () => {
        const { container } = render(<Loader className="mt-4" />);
        expect(container.firstChild).toHaveClass('mt-4');
    });
});
