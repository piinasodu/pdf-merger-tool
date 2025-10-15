
        // API Configuration
        const API_URL = 'http://localhost:8000/merge-pdfs';

        // DOM Elements
        const uploadArea = document.getElementById('uploadArea');
        const fileInput = document.getElementById('fileInput');
        const fileList = document.getElementById('fileList');
        const mergeBtn = document.getElementById('mergeBtn');
        const loader = document.getElementById('loader');
        const message = document.getElementById('message');
        const emptyState = document.getElementById('emptyState');

        // Store selected files
        let selectedFiles = [];

        // Initialize event listeners
        function init() {
            // Click to upload
            uploadArea.addEventListener('click', () => fileInput.click());

            // File input change
            fileInput.addEventListener('change', handleFileSelect);

            // Drag and drop events
            uploadArea.addEventListener('dragover', handleDragOver);
            uploadArea.addEventListener('dragleave', handleDragLeave);
            uploadArea.addEventListener('drop', handleDrop);

            // Merge button click
            mergeBtn.addEventListener('click', mergePDFs);
        }

        /**
         * Handle file selection from input
         */
        function handleFileSelect(e) {
            const files = Array.from(e.target.files);
            addFiles(files);
            fileInput.value = ''; // Reset input
        }

        /**
         * Handle drag over event
         */
        function handleDragOver(e) {
            e.preventDefault();
            uploadArea.classList.add('drag-over');
        }

        /**
         * Handle drag leave event
         */
        function handleDragLeave(e) {
            e.preventDefault();
            uploadArea.classList.remove('drag-over');
        }

        /**
         * Handle file drop
         */
        function handleDrop(e) {
            e.preventDefault();
            uploadArea.classList.remove('drag-over');

            const files = Array.from(e.dataTransfer.files);
            const pdfFiles = files.filter(file => file.type === 'application/pdf');

            if (pdfFiles.length !== files.length) {
                showMessage('Only PDF files are allowed', 'error');
            }

            if (pdfFiles.length > 0) {
                addFiles(pdfFiles);
            }
        }

        /**
         * Add files to the list
         */
        function addFiles(files) {
            // Filter only PDF files
            const pdfFiles = files.filter(file => file.type === 'application/pdf');

            if (pdfFiles.length === 0) {
                showMessage('Please select PDF files only', 'error');
                return;
            }

            // Add files to selectedFiles array
            pdfFiles.forEach(file => {
                // Check for duplicates
                const isDuplicate = selectedFiles.some(f => 
                    f.name === file.name && f.size === file.size
                );

                if (!isDuplicate) {
                    selectedFiles.push(file);
                }
            });

            updateFileList();
            updateMergeButton();
            hideMessage();
        }

        /**
         * Update the file list UI
         */
        function updateFileList() {
            if (selectedFiles.length === 0) {
                fileList.innerHTML = '';
                emptyState.classList.add('active');
                return;
            }

            emptyState.classList.remove('active');
            fileList.innerHTML = '';

            selectedFiles.forEach((file, index) => {
                const fileItem = document.createElement('div');
                fileItem.className = 'file-item';
                fileItem.innerHTML = `
                    <div class="file-info">
                        <div class="file-icon">📄</div>
                        <div class="file-name">${file.name}</div>
                    </div>
                    <button class="remove-btn" onclick="removeFile(${index})">Remove</button>
                `;
                fileList.appendChild(fileItem);
            });
        }

        /**
         * Remove file from list
         */
        function removeFile(index) {
            selectedFiles.splice(index, 1);
            updateFileList();
            updateMergeButton();
        }

        /**
         * Update merge button state
         */
        function updateMergeButton() {
            mergeBtn.disabled = selectedFiles.length < 2;
            mergeBtn.textContent = selectedFiles.length < 2 
                ? 'Select at least 2 PDFs' 
                : `Merge ${selectedFiles.length} PDFs`;
        }

        /**
         * Merge PDFs - Send request to backend
         */
        async function mergePDFs() {
            if (selectedFiles.length < 2) {
                showMessage('Please select at least 2 PDF files', 'error');
                return;
            }

            // Show loader
            loader.classList.add('active');
            mergeBtn.disabled = true;
            hideMessage();

            try {
                // Create FormData object
                const formData = new FormData();
                
                // Append each file to FormData
                selectedFiles.forEach(file => {
                    formData.append('files', file);
                });

                console.log(`Sending ${selectedFiles.length} files to merge...`);

                // Send POST request to backend
                const response = await fetch(API_URL, {
                    method: 'POST',
                    body: formData
                });

                // Check if request was successful
                if (!response.ok) {
                    const errorData = await response.json();
                    throw new Error(errorData.detail || 'Failed to merge PDFs');
                }

                // Get the merged PDF as blob
                const blob = await response.blob();

                // Extract filename from Content-Disposition header
                const contentDisposition = response.headers.get('Content-Disposition');
                let filename = 'merged_output.pdf';
                
                if (contentDisposition) {
                    const filenameMatch = contentDisposition.match(/filename="?(.+)"?/);
                    if (filenameMatch) {
                        filename = filenameMatch[1];
                    }
                }

                // Create download link and trigger download
                downloadFile(blob, filename);

                // Show success message
                showMessage('✅ PDFs merged successfully!', 'success');

                // Reset the form after successful merge
                setTimeout(() => {
                    resetForm();
                }, 2000);

                console.log('PDFs merged and downloaded successfully!');

            } catch (error) {
                console.error('Error merging PDFs:', error);
                showMessage(`❌ Error: ${error.message}`, 'error');
            } finally {
                // Hide loader
                loader.classList.remove('active');
                updateMergeButton();
            }
        }

        /**
         * Download file to user's device
         */
        function downloadFile(blob, filename) {
            // Create a temporary anchor element
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            
            // Trigger download
            document.body.appendChild(a);
            a.click();
            
            // Cleanup
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
        }

        /**
         * Show message to user
         */
        function showMessage(text, type) {
            message.textContent = text;
            message.className = `message ${type} active`;
        }

        /**
         * Hide message
         */
        function hideMessage() {
            message.classList.remove('active');
        }

        /**
         * Reset form to initial state
         */
        function resetForm() {
            selectedFiles = [];
            updateFileList();
            updateMergeButton();
            hideMessage();
        }

        // Initialize the application
        init();
 