import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import Avatar from '../Avatar';

// Mock next/image
jest.mock('next/image', () => {
    return ({ src, alt, className }: any) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} className={className} />
    );
});

describe('Avatar component', () => {
    test('renders avatar image with alt text', () => {
        render(<Avatar src="/test-image.jpg" alt="User Name" />);
        const img = screen.getByRole('img');
        expect(img).toBeInTheDocument();
        expect(img).toHaveAttribute('alt', 'User Name');
        expect(img).toHaveAttribute('src', '/test-image.jpg');
    });

    test('renders status indicator when status is provided', () => {
        const { container } = render(<Avatar src="/test.jpg" status="online" />);
        const statusIndicator = container.querySelector('.bg-success-500');
        expect(statusIndicator).toBeInTheDocument();
    });

    test('does not render status indicator when status is none', () => {
        const { container } = render(<Avatar src="/test.jpg" status="none" />);
        const statusIndicator = container.querySelector('span');
        expect(statusIndicator).not.toBeInTheDocument();
    });

    test('renders with different sizes', () => {
        const { container, rerender } = render(<Avatar src="/test.jpg" size="small" />);
        expect(container.firstChild).toHaveClass('h-8 w-8');

        rerender(<Avatar src="/test.jpg" size="xlarge" />);
        expect(container.firstChild).toHaveClass('h-14 w-14');
    });
});
