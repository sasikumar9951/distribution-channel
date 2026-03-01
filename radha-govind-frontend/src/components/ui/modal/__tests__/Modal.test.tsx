import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Modal } from '../index';

describe('Modal component', () => {
    test('does not render when isOpen is false', () => {
        render(<Modal isOpen={false} onClose={jest.fn()}><p>Content</p></Modal>);
        expect(screen.queryByText('Content')).not.toBeInTheDocument();
    });

    test('renders children when isOpen is true', () => {
        render(<Modal isOpen={true} onClose={jest.fn()}><p>Modal Content</p></Modal>);
        expect(screen.getByText('Modal Content')).toBeInTheDocument();
    });

    test('shows close button by default', () => {
        render(<Modal isOpen={true} onClose={jest.fn()}><p>Content</p></Modal>);
        // The close button is a button inside the dialog
        const buttons = screen.getAllByRole('button');
        expect(buttons.length).toBeGreaterThan(0);
    });

    test('hides close button when showCloseButton is false', () => {
        render(<Modal isOpen={true} onClose={jest.fn()} showCloseButton={false}><p>Content</p></Modal>);
        // No close button should be visible
        expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    test('calls onClose when backdrop is clicked', () => {
        const onClose = jest.fn();
        const { container } = render(<Modal isOpen={true} onClose={onClose}><p>Content</p></Modal>);
        // Click the backdrop (first child div of the fixed container)
        const backdrop = container.querySelector('[aria-hidden="true"]');
        if (backdrop) fireEvent.click(backdrop);
        expect(onClose).toHaveBeenCalled();
    });

    test('calls onClose when Escape key is pressed', () => {
        const onClose = jest.fn();
        render(<Modal isOpen={true} onClose={onClose}><p>Content</p></Modal>);
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(onClose).toHaveBeenCalled();
    });

    test('renders as fullscreen when isFullscreen is true', () => {
        const { container } = render(
            <Modal isOpen={true} onClose={jest.fn()} isFullscreen={true}><p>FS</p></Modal>
        );
        expect(container.querySelector('dialog')).toHaveClass('w-full');
    });
});
