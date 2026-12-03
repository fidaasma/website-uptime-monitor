import { useState,useEffect } from 'react'
import './AddWebsiteForm.css'

function normalizeUrlForComparison(rawUrl) {
  const parsed = new URL(rawUrl.trim())
  return parsed.href.toLowerCase().replace(/\/+$/, '')
}

function AddWebsiteForm({ existingWebsites, onAddWebsite }) {
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!successMessage) return
    const timer = setTimeout(() => setSuccessMessage(''), 3500)
    return () => clearTimeout(timer)
  }, [successMessage])

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmitting) return

    setError('')
    setSuccessMessage('')

    const trimmedName = name.trim()
    const trimmedUrl = url.trim()



    if (!trimmedName || !trimmedUrl) {
      setError('Both website name and website URL are required.')
      return
    }

    let parsedUrl
    try {
      parsedUrl = new URL(trimmedUrl)
    } catch {
      setError('Please enter a valid URL (for example, https://example.com).')
      return
    }

    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      setError('Only http:// and https:// URLs are allowed.')
      return
    }

    const normalizedNewUrl = normalizeUrlForComparison(trimmedUrl)
const isDuplicate = existingWebsites.some((site) => {
  if (site.is_active === false || site.is_active === 0) {
    return false
  }      try {
        return normalizeUrlForComparison(site.url) === normalizedNewUrl
      } catch {
        return false
      }
    })

    if (isDuplicate) {
      setError('This website URL is already in your monitored list.')
      return
    }

    setIsSubmitting(true)
    try {
      await onAddWebsite({
        name: trimmedName,
        url: parsedUrl.href.replace(/\/+$/, ''),
        check_interval_seconds: 60,
      })

      setName('')
      setUrl('')
      setSuccessMessage(
        `Added "${trimmedName}" to the database. Status is Pending until monitoring runs.`
      )
    } catch (apiError) {
      setError(apiError.message || 'Failed to add website.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="add-website" aria-label="Add website to monitor">
      <form className="add-website__form" onSubmit={handleSubmit} noValidate>
        <div className="add-website__header">
          <h2 className="add-website__title">Add Website</h2>
          <p className="add-website__subtitle">
            Newly added websites start in Pending status until monitoring runs.
          </p>
        </div>

        <div className="add-website__fields">
          <div className="add-website__field">
            <label className="add-website__label" htmlFor="website-name">
              Website Name
            </label>
            <input
              id="website-name"
              name="websiteName"
              type="text"
              className="add-website__input"
              placeholder="e.g. Portfolio Site"
              value={name}
onChange={(e) => {
  setName(e.target.value)
  if (error) setError('')
}}              disabled={isSubmitting}
              required
            />
          </div>

          <div className="add-website__field">
            <label className="add-website__label" htmlFor="website-url">
              Website URL
            </label>
            <input
              id="website-url"
              name="websiteUrl"
              type="url"
              className="add-website__input"
              placeholder="https://example.com"
              value={url}
onChange={(e) => {
  setUrl(e.target.value)
  if (error) setError('')
}}              disabled={isSubmitting}
              required
            />
          </div>

          <button
            type="submit"
            className="add-website__button"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Adding...' : 'Add Website'}
          </button>
        </div>

        {error && (
          <p className="add-website__feedback add-website__feedback--error" role="alert">
            {error}
          </p>
        )}

        {successMessage && (
          <p className="add-website__feedback add-website__feedback--success" role="status">
            {successMessage}
          </p>
        )}
      </form>
    </section>
  )
}

export default AddWebsiteForm