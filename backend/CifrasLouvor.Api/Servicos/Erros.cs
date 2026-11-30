namespace CifrasLouvor.Api.Servicos;

/// <summary>Erros de negócio, convertidos em respostas HTTP pelo tratador global (ver Program.cs).</summary>
public class NaoEncontradoException(string mensagem) : Exception(mensagem);

public class RegraException(string mensagem) : Exception(mensagem);

/// <summary>Outra pessoa salvou antes: devolve a versão atual para o app mostrar/recarregar.</summary>
public class ConflitoException(string mensagem, object atual) : Exception(mensagem)
{
    public object Atual { get; } = atual;
}
