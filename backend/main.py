"""
FastAPI Backend for PDF Merging
Merges multiple uploaded PDF files into a single document
"""

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from PyPDF2 import PdfMerger
from typing import List
import io
import logging
from datetime import datetime


logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)
print(logger)

# create  FastAPI app object
app = FastAPI(
    title="PDF Merger API",
    description="API to merge multiple PDF files into one document",
    version="1.0.0"
)

# Configure CORS middleware for supporting freontend requests
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
async def root():
    """Root endpoint """
    return {
        "message": "PDF Merger API is running",
        "endpoints": {
            "merge": "POST /merge-pdfs",
            "health": "GET /health"
        }
    }


@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {"status": "healthy", "timestamp": datetime.now().isoformat()}


@app.post("/merge-pdfs")
async def merge_pdfs(files: List[UploadFile] = File(...)):
    """
    Merge multiple PDF files into a single PDF document
    
    Args:
        files: List of uploaded PDF files
        
    Returns:
        StreamingResponse: Merged PDF file as downloadable response
        
    Raises:
        HTTPException: If no files provided, invalid files, or merge fails
    """
    
    # Validate that files were provided 
    if not files or len(files) == 0:
        logger.error("No files provided for merging")
        raise HTTPException(
            status_code=400,
            detail="No files provided. Please upload at least one PDF file."
        )
    
    # Log received files
    logger.info(f"Received {len(files)} file(s) for merging:")
    for idx, file in enumerate(files, 1):
        logger.info(f"  {idx}. {file.filename} (Content-Type: {file.content_type})")
    
    # Validate file types
    invalid_files = []
    for file in files:
        if file.content_type != "application/pdf":
            invalid_files.append(file.filename)
    
    if invalid_files:
        logger.error(f"Invalid file types detected: {invalid_files}")
        raise HTTPException(
            status_code=400,
            detail=f"Invalid file type(s). Only PDF files are allowed. Invalid files: {', '.join(invalid_files)}"
        )
    
    # Initialize PDF merger
    merger = PdfMerger()
    
    try:
        # Read and merge PDFs in upload order
        for idx, file in enumerate(files, 1):
            try:
                # Read file content
                pdf_content = await file.read()
                
                # Validate PDF content is not empty
                if len(pdf_content) == 0:
                    logger.error(f"File {file.filename} is empty")
                    raise HTTPException(
                        status_code=400,
                        detail=f"File '{file.filename}' is empty"
                    )
                
                # Create BytesIO object from content
                pdf_file = io.BytesIO(pdf_content)
                
                # Append to merger
                merger.append(pdf_file)
                logger.info(f"Successfully added {file.filename} to merge queue (position {idx})")
                
            except Exception as e:
                logger.error(f"Error processing file {file.filename}: {str(e)}")
                merger.close()
                raise HTTPException(
                    status_code=400,
                    detail=f"Error processing file '{file.filename}': {str(e)}"
                )
        
        # Create output buffer
        output_buffer = io.BytesIO()
        
        # Write merged PDF to buffer
        merger.write(output_buffer)
        merger.close()
        
        # Reset buffer position to beginning
        output_buffer.seek(0)
        
        # Generate filename with timestamp
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        output_filename = f"merged_output_{timestamp}.pdf"
        
        logger.info(f"✅ Successfully merged {len(files)} PDF file(s) into {output_filename}")
        logger.info(f"Output size: {len(output_buffer.getvalue())} bytes")
        
        # Return merged PDF as downloadable response
        return StreamingResponse(
            output_buffer,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f"attachment; filename={output_filename}"
            }
        )
        
    except HTTPException:
        # Re-raise HTTP exceptions
        raise
        
    except Exception as e:
        # Handle unexpected errors
        logger.error(f"Unexpected error during PDF merge: {str(e)}")
        if merger:
            merger.close()
        raise HTTPException(
            status_code=500,
            detail=f"An error occurred while merging PDFs: {str(e)}"
        )


@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    """Global exception handler for unhandled errors"""
    logger.error(f"Unhandled exception: {str(exc)}")
    return {
        "error": "Internal server error",
        "detail": "An unexpected error occurred. Please try again."
    }


if __name__ == "__main__":
    import uvicorn
    
    # Run the application
    logger.info("Starting PDF Merger API server...")
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info"
    )