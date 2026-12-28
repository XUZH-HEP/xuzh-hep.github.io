# Two changes to how papers are listed. The BibTeX behind the Bib button keeps
# the official title and full names.
#
# * A paper with a "pagetitle" in papers.bib is listed under it, so that the page
#   can use sentence case.
# * The site owner's name in author lists is abbreviated, as is usual in talks.
require "jekyll/scholar"

module PublicationList
  def liquidify(entry)
    super.tap { |fields| fields["title"] = fields["pagetitle"] if fields["pagetitle"] }
  end

  def bibliography_tag(entry, index)
    first, last, short = site.config.values_at("first_name", "last_name", "short_name")
    html = super
    return html unless short

    html.sub(%r{<em>\s*#{Regexp.escape(first)}\s+#{Regexp.escape(last)}\s*</em>}, %(<em title="#{first} #{last}">#{short}</em>))
  end
end

Jekyll::Scholar::Utilities.prepend(PublicationList)
