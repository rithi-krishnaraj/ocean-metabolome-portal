import { useEffect, useRef, useState } from 'react'
import Papa from 'papaparse'
import { AlertTriangle, FileText, Upload } from 'lucide-react'

// The table file types the dataset upload accepts.
export const TABLE_FILE_TYPES = '.csv,.tsv,.txt,.xlsx,.parquet'

const LATITUDE_NAMES = ['latitude', 'lat', 'attribute_latitude']
const LONGITUDE_NAMES = ['longitude', 'lon', 'long', 'attribute_longitude']

// An area to drop a file on, or click to choose one.
export function FileDrop({ label, accept, onFile, file, hint = '' }) {
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)

  function receive(newFile) {
    if (newFile) onFile(newFile)
  }

  return (
    <div
      className={`border-2 border-dashed rounded-lg p-4 text-center cursor-pointer transition-colors
        ${dragging ? 'border-ocean-400 bg-ocean-900/20' : 'border-slate-600 hover:border-slate-500'}`}
      onClick={() => inputRef.current?.click()}
      onDragOver={(event) => {
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        receive(event.dataTransfer.files[0])
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(event) => receive(event.target.files[0])}
      />
      {file ? (
        <div className="flex items-center justify-center gap-2 text-ocean-400">
          <FileText size={16} />
          <span className="text-sm font-medium">{file.name}</span>
        </div>
      ) : (
        <div className="text-slate-500">
          <Upload size={20} className="mx-auto mb-1" />
          <p className="text-sm">{label}</p>
          {hint && <p className="text-xs mt-0.5">{hint}</p>}
        </div>
      )}
    </div>
  )
}

// A FileDrop for the metadata table. For text tables it reads the header row and warns
// when there are no latitude and longitude columns. Excel and Parquet files are checked
// by the server instead.
export function MetadataFileDrop({ onFile, file, onValidChange = () => {} }) {
  const [warning, setWarning] = useState('')

  useEffect(() => {
    if (!file) {
      setWarning('')
      onValidChange(false)
    }
  }, [file, onValidChange])

  function check(newFile) {
    setWarning('')

    if (/\.(xlsx|parquet)$/i.test(newFile.name)) {
      onValidChange(true)
      onFile(newFile)
      return
    }

    Papa.parse(newFile, {
      preview: 2,
      skipEmptyLines: true,
      error: () => {
        setWarning(
          `Could not read metadata headers from "${newFile.name}". ` +
            `Please upload a valid csv/tsv/txt metadata file with Latitude/Longitude columns.`,
        )
        onValidChange(false)
        onFile(newFile)
      },
      complete: (results) => {
        const headers = results.data[0] ?? []
        if (!Array.isArray(headers) || headers.length === 0) {
          setWarning(
            `Could not detect metadata headers in "${newFile.name}". ` +
              `Please upload a valid metadata table with Latitude/Longitude columns.`,
          )
          onValidChange(false)
          onFile(newFile)
          return
        }

        const lowerHeaders = headers.map((header) => header.toLowerCase())
        const hasLatitude = lowerHeaders.some((header) => LATITUDE_NAMES.includes(header))
        const hasLongitude = lowerHeaders.some((header) => LONGITUDE_NAMES.includes(header))
        if (hasLatitude && hasLongitude) {
          onValidChange(true)
        } else {
          setWarning(
            `No latitude/longitude columns detected in "${newFile.name}". ` +
              `Expected columns like: Latitude, longitude, lat, lon. ` +
              `This dataset cannot be submitted to the dataset library.`,
          )
          onValidChange(false)
        }
        onFile(newFile)
      },
    })
  }

  return (
    <div className="space-y-2">
      <FileDrop
        label="Metadata Table"
        accept={TABLE_FILE_TYPES}
        onFile={check}
        file={file}
        hint="Must include Latitude & Longitude columns for map display"
      />
      {warning && (
        <div className="flex gap-2 text-xs text-yellow-400 bg-yellow-900/20 border border-yellow-700/50 rounded p-2">
          <AlertTriangle size={14} className="shrink-0 mt-0.5" />
          <span>{warning}</span>
        </div>
      )}
    </div>
  )
}
